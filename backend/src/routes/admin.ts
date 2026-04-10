import { Router } from 'express';
import { authenticateApiKey, requireRole } from '../middleware/auth.js';
import { adminRateLimiter } from '../middleware/rateLimit.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { db } from '../lib/db.js';
import { getMetrics } from '../lib/metrics.js';

const router = Router();

// All admin routes require admin role
router.use(authenticateApiKey);
router.use(requireRole(['admin']));
router.use(adminRateLimiter);

// Platform metrics
router.get('/metrics', asyncHandler(async (req, res) => {
  const metrics = await getMetrics();
  res.set('Content-Type', 'text/plain');
  res.send(metrics);
}));

// Dashboard stats
router.get('/dashboard', asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalAgents,
    totalTransactions,
    totalRevenue,
    recentTransactions,
    topAgents,
  ] = await Promise.all([
    db.user.count(),
    db.agent.count(),
    db.transaction.count(),
    db.transaction.aggregate({
      _sum: { amountUsdc: true },
    }),
    db.transaction.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        agent: { select: { name: true, slug: true } },
        caller: { select: { email: true } },
      },
    }),
    db.agent.findMany({
      take: 10,
      orderBy: { totalCalls: 'desc' },
      select: {
        id: true,
        name: true,
        slug: true,
        totalCalls: true,
        priceUsdc: true,
      },
    }),
  ]);

  res.json({
    stats: {
      totalUsers,
      totalAgents,
      totalTransactions,
      totalRevenue: totalRevenue._sum.amountUsdc || 0,
    },
    recentTransactions: recentTransactions.map(t => ({
      ...t,
      amountUsdc: parseFloat(t.amountUsdc.toString()),
    })),
    topAgents: topAgents.map(a => ({
      ...a,
      priceUsdc: parseFloat(a.priceUsdc.toString()),
    })),
  });
}));

// List all users
router.get('/users', asyncHandler(async (req, res) => {
  const { page = '1', limit = '50' } = req.query;
  const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

  const [users, total] = await Promise.all([
    db.user.findMany({
      skip,
      take: parseInt(limit as string),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        stellarAddress: true,
        createdAt: true,
        _count: {
          select: {
            ownedAgents: true,
          },
        },
      },
    }),
    db.user.count(),
  ]);

  res.json({
    users,
    pagination: {
      page: parseInt(page as string),
      limit: parseInt(limit as string),
      total,
      pages: Math.ceil(total / parseInt(limit as string)),
    },
  });
}));

// Update user role
router.patch('/users/:id/role', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!['consumer', 'developer', 'admin'].includes(role)) {
    res.status(400).json({ error: 'Invalid role' });
    return;
  }

  const user = await db.user.update({
    where: { id },
    data: { role },
    select: {
      id: true,
      email: true,
      role: true,
    },
  });

  res.json({ user });
}));

// List all agents (including inactive)
router.get('/agents', asyncHandler(async (req, res) => {
  const { page = '1', limit = '50' } = req.query;
  const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

  const [agents, total] = await Promise.all([
    db.agent.findMany({
      skip,
      take: parseInt(limit as string),
      orderBy: { createdAt: 'desc' },
      include: {
        owner: {
          select: { email: true },
        },
        _count: {
          select: { transactions: true },
        },
      },
    }),
    db.agent.count(),
  ]);

  res.json({
    agents: agents.map(a => ({
      ...a,
      priceUsdc: parseFloat(a.priceUsdc.toString()),
    })),
    pagination: {
      page: parseInt(page as string),
      limit: parseInt(limit as string),
      total,
      pages: Math.ceil(total / parseInt(limit as string)),
    },
  });
}));

// Toggle agent active status
router.patch('/agents/:id/status', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { active } = req.body;

  const agent = await db.agent.update({
    where: { id },
    data: { active },
  });

  res.json({ agent });
}));

// System health check
router.get('/health', asyncHandler(async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: true,
      redis: true,
    },
  };

  // Check database
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    health.services.database = false;
    health.status = 'unhealthy';
  }

  res.json(health);
}));

export default router;
