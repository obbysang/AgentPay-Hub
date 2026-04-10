import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, isProduction } from './lib/config.js';
import { logger } from './lib/logger.js';
import { connectDatabase, disconnectDatabase } from './lib/db.js';
import { verifyVaultConnection } from './lib/vault.js';
import { loadBuiltInAgents } from './lib/agentLoader.js';
import { errorHandler, AppError } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { apiRequestDuration, apiRequestsTotal } from './lib/metrics.js';

// Import routes
import agentsRouter from './routes/agents.js';
import walletRouter from './routes/wallet.js';
import workflowsRouter from './routes/workflows.js';
import authRouter from './routes/auth.js';
import adminRouter from './routes/admin.js';
import healthRouter from './routes/health.js';

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: isProduction(),
  crossOriginEmbedderPolicy: isProduction(),
}));

app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));

// Request timing middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route?.path || req.path;
    
    apiRequestDuration.observe(
      { method: req.method, route },
      duration
    );
    
    apiRequestsTotal.inc({
      method: req.method,
      route,
      status_code: res.statusCode.toString(),
    });
  });
  
  next();
});

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
app.use(apiRateLimiter);

// Request logging
app.use((req, res, next) => {
  logger.debug('Request', {
    method: req.method,
    path: req.path,
    ip: req.ip,
  });
  next();
});

// API routes
app.use('/health', healthRouter);
app.use('/api/agents', agentsRouter);
app.use('/api/wallet', walletRouter);
app.use('/api/workflows', workflowsRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);

// Metrics endpoint (public for Prometheus in production)
app.get('/metrics', async (req, res) => {
  const { getMetrics } = await import('./lib/metrics.js');
  res.set('Content-Type', 'text/plain');
  res.send(await getMetrics());
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use(errorHandler);

// Start server
async function startServer(): Promise<void> {
  try {
    // Connect to database
    await connectDatabase();
    
    // Verify Vault connection
    const vaultReady = await verifyVaultConnection();
    if (!vaultReady) {
      logger.warn('Vault not ready - wallet operations may fail');
    }
    
    // Load built-in agents
    await loadBuiltInAgents();
    
    // Start listening
    app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`, {
        environment: config.nodeEnv,
        port: config.port,
      });
    });
  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

// Graceful shutdown
async function shutdown(): Promise<void> {
  logger.info('Shutting down gracefully...');
  
  try {
    await disconnectDatabase();
    logger.info('Database disconnected');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', { error });
    process.exit(1);
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start if this file is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}

export { app, startServer };
export default app;
