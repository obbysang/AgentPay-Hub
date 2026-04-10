import { Router } from 'express';
import { authenticateApiKey, optionalAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { db } from '../lib/db.js';
import { 
  getWalletBalance, 
  getWalletTransactions,
  withdrawEarnings,
  getAgentWallet 
} from '../services/walletService.js';
import { validatePublicKey } from '../lib/stellar.js';

const router = Router();

// Get wallet balance by Stellar address
router.get('/:address/balance', optionalAuth, asyncHandler(async (req, res) => {
  const { address } = req.params;

  if (!validatePublicKey(address)) {
    res.status(400).json({ error: 'Invalid Stellar address' });
    return;
  }

  const balance = await getWalletBalance(address);

  res.json({
    address,
    ...balance,
  });
}));

// Get user's wallets (both personal and agent wallets)
router.get('/', authenticateApiKey, asyncHandler(async (req, res) => {
  const user = await db.user.findUnique({
    where: { id: req.user!.userId },
    select: { stellarAddress: true },
  });

  const agents = await db.agent.findMany({
    where: { ownerId: req.user!.userId },
    select: { id: true, name: true, slug: true, stellarAddress: true },
  });

  const wallets = [];

  // User's personal wallet
  if (user?.stellarAddress) {
    const balance = await getWalletBalance(user.stellarAddress);
    wallets.push({
      type: 'personal',
      address: user.stellarAddress,
      ...balance,
    });
  }

  // Agent wallets
  for (const agent of agents) {
    if (agent.stellarAddress) {
      const balance = await getWalletBalance(agent.stellarAddress);
      wallets.push({
        type: 'agent',
        agentId: agent.id,
        agentSlug: agent.slug,
        agentName: agent.name,
        address: agent.stellarAddress,
        ...balance,
      });
    }
  }

  res.json({ wallets });
}));

// Get wallet transactions
router.get('/:address/transactions', optionalAuth, asyncHandler(async (req, res) => {
  const { address } = req.params;
  const { limit = '20' } = req.query;

  if (!validatePublicKey(address)) {
    res.status(400).json({ error: 'Invalid Stellar address' });
    return;
  }

  const transactions = await getWalletTransactions(address, parseInt(limit as string));

  res.json({
    address,
    transactions,
  });
}));

// Withdraw earnings to external address
router.post('/withdraw', authenticateApiKey, asyncHandler(async (req, res) => {
  const { agentId, destinationAddress, amount } = req.body;

  if (!agentId || !destinationAddress || !amount) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  if (!validatePublicKey(destinationAddress)) {
    res.status(400).json({ error: 'Invalid destination address' });
    return;
  }

  // Verify ownership
  const agent = await db.agent.findUnique({
    where: { id: agentId },
    select: { ownerId: true },
  });

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  if (agent.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const result = await withdrawEarnings(agentId, destinationAddress, amount);

  res.json({
    message: 'Withdrawal submitted',
    txHash: result.txHash,
  });
}));

// Get agent wallet
router.get('/agent/:agentId', authenticateApiKey, asyncHandler(async (req, res) => {
  const { agentId } = req.params;

  const agent = await db.agent.findUnique({
    where: { id: agentId },
    select: { ownerId: true },
  });

  if (!agent) {
    res.status(404).json({ error: 'Agent not found' });
    return;
  }

  if (agent.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  const wallet = await getAgentWallet(agentId);

  if (!wallet) {
    res.status(404).json({ error: 'Wallet not found' });
    return;
  }

  res.json(wallet);
}));

export default router;
