import Redis from 'ioredis';
import { config } from './config.js';
import { logger } from './logger.js';
import { isDevelopment } from './config.js';

// Parse Redis URL
const redisUrl = new URL(config.redisUrl);

// Create Redis client with better error handling
let redis: Redis;

try {
  redis = new Redis({
    host: redisUrl.hostname,
    port: parseInt(redisUrl.port, 10) || 6379,
    password: redisUrl.password || undefined,
    maxRetriesPerRequest: isDevelopment() ? 1 : 3,
    enableReadyCheck: false, // Disable ready check to avoid initial connection issues
    lazyConnect: true,
    retryStrategy: (times) => {
      if (isDevelopment() && times > 1) {
        return null; // Stop retrying in development
      }
      return Math.min(times * 50, 2000);
    },
  });
} catch {
  // Fallback to dummy Redis instance for development
  redis = new Redis({
    lazyConnect: true,
  });
}

// Track connection state
let isRedisConnected = false;

redis.on('connect', () => {
  isRedisConnected = true;
  logger.info('Redis connected');
});

redis.on('ready', () => {
  logger.info('Redis ready');
});

redis.on('error', () => {
  // Suppress errors in development
  if (!isDevelopment()) {
    logger.error('Redis error');
  }
});

// Try to connect, but don't fail in development
redis.connect().catch(() => {
  if (isDevelopment()) {
    logger.warn('Redis not available - using in-memory fallback');
  }
});

// In-memory fallback for development
const memoryStore = new Map<string, { value: string; expiresAt: number }>();

function cleanupMemoryStore(): void {
  const now = Date.now();
  for (const [key, item] of memoryStore.entries()) {
    if (item.expiresAt < now) {
      memoryStore.delete(key);
    }
  }
}

// Rate limiting helper
export async function checkRateLimit(
  key: string, 
  maxRequests: number, 
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  // Use in-memory store in development if Redis is not connected
  if (isDevelopment() && !isRedisConnected) {
    cleanupMemoryStore();
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const windowKey = `${key}:${Math.floor(now / windowMs)}`;
    
    const current = parseInt(memoryStore.get(windowKey)?.value || '0', 10);
    const newCount = current + 1;
    
    memoryStore.set(windowKey, {
      value: newCount.toString(),
      expiresAt: now + windowMs,
    });
    
    const allowed = newCount <= maxRequests;
    const remaining = Math.max(0, maxRequests - newCount);
    const resetAt = new Date((Math.floor(now / windowMs) + 1) * windowMs);
    
    return { allowed, remaining, resetAt };
  }

  try {
    const now = new Date();
    const windowKey = `ratelimit:${key}:${Math.floor(now.getTime() / 1000 / windowSeconds)}`;
    
    const pipeline = redis.pipeline();
    pipeline.incr(windowKey);
    pipeline.expire(windowKey, windowSeconds);
    
    const results = await pipeline.exec();
    const count = results?.[0]?.[1] as number || 0;
    
    const allowed = count <= maxRequests;
    const remaining = Math.max(0, maxRequests - count);
    const resetAt = new Date((Math.floor(now.getTime() / 1000 / windowSeconds) + 1) * windowSeconds * 1000);
    
    return { allowed, remaining, resetAt };
  } catch {
    // If Redis fails, allow the request (fail open for availability)
    return { allowed: true, remaining: maxRequests, resetAt: new Date(Date.now() + windowSeconds * 1000) };
  }
}

// Transaction cache helpers
export async function isTransactionUsed(txHash: string): Promise<boolean> {
  if (isDevelopment() && !isRedisConnected) {
    cleanupMemoryStore();
    const item = memoryStore.get(`tx:used:${txHash}`);
    return item ? parseInt(item.value, 10) === 1 : false;
  }

  try {
    const exists = await redis.get(`tx:used:${txHash}`);
    return exists === '1';
  } catch {
    return false;
  }
}

export async function markTransactionUsed(txHash: string, ttlSeconds = 86400): Promise<void> {
  if (isDevelopment() && !isRedisConnected) {
    memoryStore.set(`tx:used:${txHash}`, {
      value: '1',
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return;
  }

  try {
    await redis.setex(`tx:used:${txHash}`, ttlSeconds, '1');
  } catch {
    // Ignore errors
  }
}

// Session cache helpers
export async function cacheSession(sessionId: string, data: object, ttlSeconds = 900): Promise<void> {
  if (isDevelopment() && !isRedisConnected) {
    memoryStore.set(`session:${sessionId}`, {
      value: JSON.stringify(data),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return;
  }

  try {
    await redis.setex(`session:${sessionId}`, ttlSeconds, JSON.stringify(data));
  } catch {
    // Ignore errors
  }
}

export async function getSession(sessionId: string): Promise<object | null> {
  if (isDevelopment() && !isRedisConnected) {
    cleanupMemoryStore();
    const item = memoryStore.get(`session:${sessionId}`);
    return item ? JSON.parse(item.value) : null;
  }

  try {
    const data = await redis.get(`session:${sessionId}`);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export async function deleteSession(sessionId: string): Promise<void> {
  if (isDevelopment() && !isRedisConnected) {
    memoryStore.delete(`session:${sessionId}`);
    return;
  }

  try {
    await redis.del(`session:${sessionId}`);
  } catch {
    // Ignore errors
  }
}

export default redis;
