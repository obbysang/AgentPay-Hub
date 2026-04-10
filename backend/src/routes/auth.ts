import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../lib/db.js';
import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { authenticateJwt } from '../middleware/auth.js';
import { cacheSession, deleteSession } from '../lib/redis.js';
import crypto from 'crypto';

const router = Router();

// Generate API key
router.post('/api-key', authenticateJwt, asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  
  // Generate new API key
  const apiKey = `apk_${crypto.randomBytes(32).toString('hex')}`;
  const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

  // Update user record
  await db.user.update({
    where: { id: userId },
    data: { apiKeyHash },
  });

  // Log creation
  logger.info('API key generated', { userId });

  res.json({
    apiKey,
    message: 'Store this API key securely. It will not be shown again.',
  });
}));

// Revoke API key
router.delete('/api-key', authenticateJwt, asyncHandler(async (req, res) => {
  const userId = req.user!.userId;

  await db.user.update({
    where: { id: userId },
    data: { apiKeyHash: null },
  });

  logger.info('API key revoked', { userId });

  res.json({ message: 'API key revoked successfully' });
}));

// Get current user
router.get('/me', authenticateJwt, asyncHandler(async (req, res) => {
  const user = await db.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      email: true,
      stellarAddress: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json({ user });
}));

// Update user profile
router.patch('/me', authenticateJwt, asyncHandler(async (req, res) => {
  const { stellarAddress } = req.body;

  const user = await db.user.update({
    where: { id: req.user!.userId },
    data: {
      stellarAddress,
    },
    select: {
      id: true,
      email: true,
      stellarAddress: true,
      role: true,
      createdAt: true,
    },
  });

  res.json({ user });
}));

// Mock login (for development - in production, use OAuth)
router.post('/login', asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }

  // Find or create user
  let user = await db.user.findUnique({
    where: { email },
  });

  if (!user) {
    user = await db.user.create({
      data: { email },
    });
    logger.info('New user created', { userId: user.id, email });
  }

  // Generate JWT
  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiry }
  );

  // Cache session
  await cacheSession(token, {
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
  });
}));

// Logout
router.post('/logout', authenticateJwt, asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.substring(7);

  if (token) {
    await deleteSession(token);
  }

  res.json({ message: 'Logged out successfully' });
}));

// Refresh token
router.post('/refresh', authenticateJwt, asyncHandler(async (req, res) => {
  const user = await db.user.findUnique({
    where: { id: req.user!.userId },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiry }
  );

  res.json({ token });
}));

export default router;
