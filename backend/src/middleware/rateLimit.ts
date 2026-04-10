import rateLimit from 'express-rate-limit';
import { logger } from '../lib/logger.js';
import { isDevelopment } from '../lib/config.js';

// Use in-memory store for rate limiting in development
const memoryRateLimits = new Map<string, { count: number; resetAt: number }>();

function cleanupMemoryRateLimits(): void {
  const now = Date.now();
  for (const [key, item] of memoryRateLimits.entries()) {
    if (item.resetAt < now) {
      memoryRateLimits.delete(key);
    }
  }
}

function checkMemoryRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  cleanupMemoryRateLimits();
  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const windowKey = `${key}:${windowStart}`;
  
  const current = memoryRateLimits.get(windowKey);
  if (!current) {
    memoryRateLimits.set(windowKey, { count: 1, resetAt: windowStart + windowMs });
    return true;
  }
  
  if (current.count >= maxRequests) {
    return false;
  }
  
  current.count++;
  return true;
}

// General API rate limit: 100 requests per minute per IP
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDevelopment(), // Skip rate limiting in development
  keyGenerator: (req): string => {
    return req.ip || 'unknown';
  },
  handler: (req, res): void => {
    logger.warn('Rate limit exceeded', { ip: req.ip, path: req.path });
    res.status(429).json({
      error: 'Too many requests',
      retryAfter: Math.ceil(60),
    });
  },
});

// Strict rate limit for unauthenticated endpoints: 10 requests per minute per IP
export const strictRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDevelopment(),
  handler: (req, res): void => {
    res.status(429).json({
      error: 'Rate limit exceeded. Please authenticate for higher limits.',
      retryAfter: Math.ceil(60),
    });
  },
});

// Agent execution rate limit: 1000 requests per hour per API key
export const agentExecutionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDevelopment(),
  keyGenerator: (req): string => {
    return (req as Record<string, string>).apiKey || 
           (req as { user?: { userId: string } }).user?.userId || 
           req.ip || 'unknown';
  },
  handler: (req, res): void => {
    res.status(429).json({
      error: 'Agent execution rate limit exceeded',
      retryAfter: Math.ceil(60 * 60),
    });
  },
});

// Payment endpoint rate limit: 100 requests per minute per IP
export const paymentRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDevelopment(),
  handler: (req, res): void => {
    res.status(429).json({
      error: 'Payment verification rate limit exceeded',
      retryAfter: Math.ceil(60),
    });
  },
});

// Admin endpoint rate limit: 1000 requests per hour per admin
export const adminRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isDevelopment(),
  keyGenerator: (req): string => {
    return (req as { user?: { userId: string } }).user?.userId || req.ip || 'unknown';
  },
});

export default {
  apiRateLimiter,
  strictRateLimiter,
  agentExecutionLimiter,
  paymentRateLimiter,
  adminRateLimiter,
};
