import { Router } from 'express';
import { db } from '../lib/db.js';
import { x402Middleware } from '../middleware/x402.js';
import { authenticateApiKey, optionalAuth } from '../middleware/auth.js';
import { agentExecutionLimiter } from '../middleware/rateLimit.js';
import { executeAgent } from '../services/agentExecutor.js';
import { provisionAgentWallet } from '../services/walletService.js';
import { logger } from '../lib/logger.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { listAgents, isBuiltInAgent, loadAgent } from '../lib/agentLoader.js';
import { Agent, Decimal } from '../types/index.js';

const router = Router();

// Get pricing function for x402 middleware
async function getAgentPrice(agentId: string): Promise<number> {
  // Check built-in agents first
  if (isBuiltInAgent(agentId)) {
    const agent = loadAgent(agentId);
    return agent.manifest.priceUsdc;
  }

  // Check database
  const agent = await db.agent.findUnique({
    where: { slug: agentId },
    select: { priceUsdc: true },
  });

  if (!agent) {
    throw new Error('Agent not found');
  }

  return parseFloat(agent.priceUsdc.toString());
}

// List all agents
router.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const { category, search } = req.query;
  
  const dbAgents = await db.agent.findMany({
    where: {
      active: true,
      ...(category && { category: category as string }),
      ...(search && {
        OR: [
          { name: { contains: search as string, mode: 'insensitive' } },
          { description: { contains: search as string, mode: 'insensitive' } },
        ],
      }),
    },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      category: true,
      priceUsdc: true,
      totalCalls: true,
      successRate: true,
      inputSchema: true,
      outputSchema: true,
    },
  });

  // Include built-in agents
  const builtInAgents = listAgents().map(manifest => ({
    id: manifest.id,
    slug: manifest.id,
    name: manifest.name,
    description: manifest.description,
    category: manifest.category || 'general',
    priceUsdc: manifest.priceUsdc,
    totalCalls: BigInt(0),
    successRate: null as Decimal | null,
    inputSchema: manifest.inputSchema,
    outputSchema: manifest.outputSchema,
    builtIn: true,
  }));

  // Merge and deduplicate
  const allAgents: Agent[] = [...dbAgents, ...builtInAgents];
  
  res.json({
    agents: allAgents.map(a => ({
      ...a,
      priceUsdc: parseFloat(a.priceUsdc.toString()),
    })),
  });
}));

// Get agent details
router.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Check built-in agents first
  if (isBuiltInAgent(id)) {
    const agent = loadAgent(id);
    res.json({
      agent: {
        ...agent.manifest,
        slug: agent.manifest.id,
        builtIn: true,
      },
    });
    return;
  }

  const agent = await db.agent.findUnique({
    where: { slug: id },
    include: {
      owner: {
        select: {
          id: true,
          email: true,
        },
      },
    },
  });

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  res.json({
    agent: {
      ...agent,
      priceUsdc: parseFloat(agent.priceUsdc.toString()),
    },
  });
}));

// Execute agent (payment-gated)
router.post(
  '/:agentId/execute',
  x402Middleware(getAgentPrice),
  agentExecutionLimiter,
  asyncHandler(async (req, res) => {
    const { agentId } = req.params;
    const payload = req.body;
    const paymentProof = req.paymentProof!;

    const result = await executeAgent({
      agentId,
      payload,
      txHash: paymentProof.txHash!,
      callerId: req.user?.userId,
    });

    res.json(result);
  })
);

// Register new agent
router.post(
  '/register',
  authenticateApiKey,
  asyncHandler(async (req, res) => {
    const {
      name,
      description,
      category,
      priceUsdc,
      inputSchema,
      outputSchema,
      systemPrompt,
      modelProvider,
    } = req.body;

    // Validate required fields
    if (!name || !priceUsdc) {
      res.status(400).json({ error: 'Missing required fields: name, priceUsdc' });
      return;
    }

    // Generate slug
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now();

    // Create agent in database
    const agent = await db.agent.create({
      data: {
        ownerId: req.user!.userId,
        slug,
        name,
        description,
        category,
        priceUsdc,
        inputSchema,
        outputSchema,
        systemPrompt,
        modelProvider: modelProvider || 'anthropic',
        stellarAddress: '', // Will be set after wallet provisioning
      },
    });

    // Provision wallet
    const stellarAddress = await provisionAgentWallet(agent.id);

    res.status(201).json({
      agent: {
        ...agent,
        stellarAddress,
        priceUsdc: parseFloat(agent.priceUsdc.toString()),
      },
      message: 'Agent registered successfully',
    });
  })
);

// Get agent transactions
router.get(
  '/:id/transactions',
  authenticateApiKey,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { limit = '20', offset = '0' } = req.query;

    const agent = await db.agent.findUnique({
      where: { slug: id },
      select: { id: true, ownerId: true },
    });

    if (!agent) {
      res.status(404).json({ error: 'Agent not found' });
      return;
    }

    // Only owner can view transactions
    if (agent.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const transactions = await db.transaction.findMany({
      where: { agentId: agent.id },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
    });

    const total = await db.transaction.count({
      where: { agentId: agent.id },
    });

    res.json({
      transactions: transactions.map(t => ({
        ...t,
        amountUsdc: parseFloat(t.amountUsdc.toString()),
      })),
      total,
    });
  })
);

// Update agent
router.patch(
  '/:id',
  authenticateApiKey,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updates = req.body;

    const agent = await db.agent.findUnique({
      where: { slug: id },
      select: { id: true, ownerId: true },
    });

    if (!agent) {
      res.status(404).json({ error: 'Agent not found' });
      return;
    }

    if (agent.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const updated = await db.agent.update({
      where: { id: agent.id },
      data: updates,
    });

    res.json({
      agent: {
        ...updated,
        priceUsdc: parseFloat(updated.priceUsdc.toString()),
      },
    });
  })
);

// Delete agent
router.delete(
  '/:id',
  authenticateApiKey,
  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const agent = await db.agent.findUnique({
      where: { slug: id },
      select: { id: true, ownerId: true },
    });

    if (!agent) {
      res.status(404).json({ error: 'Agent not found' });
      return;
    }

    if (agent.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    await db.agent.delete({ where: { id: agent.id } });

    res.json({ message: 'Agent deleted successfully' });
  })
);

export default router;
