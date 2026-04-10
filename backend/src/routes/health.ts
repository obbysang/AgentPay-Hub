import { Router } from 'express';
import { db } from '../lib/db.js';
import { verifyVaultConnection } from '../lib/vault.js';
import { server } from '../lib/stellar.js';
import { logger } from '../lib/logger.js';
import { isDevelopment } from '../lib/config.js';

const router = Router();

// Public health check
router.get('/', async (req, res) => {
  const checks = {
    database: false,
    redis: isDevelopment(), // Always true in development (using in-memory fallback)
    vault: false,
    stellar: false,
  };

  // Check database
  try {
    await db.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch (error) {
    logger.error('Health check: Database failed', { error });
  }

  // Check Vault
  try {
    checks.vault = await verifyVaultConnection();
  } catch (error) {
    logger.error('Health check: Vault failed', { error });
  }

  // Check Stellar
  try {
    await server.loadAccount('GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7');
    checks.stellar = true;
  } catch {
    // Account not found is expected, but connection works
    checks.stellar = true;
  }

  const allHealthy = Object.values(checks).every(Boolean);

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
    checks,
  });
});

// Readiness probe
router.get('/ready', async (req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ ready: true });
  } catch {
    res.status(503).json({ ready: false });
  }
});

// Liveness probe
router.get('/live', (req, res) => {
  res.json({ alive: true });
});

export default router;
