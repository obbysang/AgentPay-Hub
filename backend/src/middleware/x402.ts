import { Request, Response, NextFunction } from 'express';
import { verifyPayment } from '../services/paymentService.js';
import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';
import { PaymentRequest, PaymentVerification } from '../types/index.js';

// Extend Express Request type to include payment proof
declare global {
  namespace Express {
    interface Request {
      paymentProof?: PaymentVerification;
    }
  }
}

export type PricingFunction = (agentId: string) => Promise<number>;

export function x402Middleware(pricingFn: PricingFunction) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const agentId = req.params.agentId || req.params.id;
    const requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();

    try {
      // Check for payment header
      const paymentHeader = req.headers['x-payment'] as string;

      if (!paymentHeader) {
        // No payment provided - return 402 with payment requirements
        const price = await pricingFn(agentId);
        
        if (!price || price <= 0) {
          res.status(400).json({ error: 'Invalid agent pricing' });
          return;
        }

        const paymentRequest: PaymentRequest = {
          network: 'stellar',
          asset: 'USDC',
          amount: price.toString(),
          destination: config.platformWalletAddress,
          memo: requestId.slice(0, 28), // Stellar memos are max 28 bytes
          expiry: Date.now() + 300_000, // 5 minute window
        };

        logger.debug('Payment required', { agentId, requestId, amount: price });

        res.status(402).json({
          error: 'Payment Required',
          payment: paymentRequest,
        });
        return;
      }

      // Verify payment
      const [network, txHash] = paymentHeader.split(':');

      if (network !== 'stellar' || !txHash) {
        res.status(400).json({ error: 'Invalid payment header format' });
        return;
      }

      const price = await pricingFn(agentId);
      const verified = await verifyPayment(txHash, {
        expectedAmount: price,
        expectedDest: config.platformWalletAddress,
        memo: requestId.slice(0, 28),
      });

      if (!verified.ok) {
        logger.warn('Payment verification failed', { 
          agentId, 
          txHash, 
          reason: verified.reason 
        });
        
        res.status(402).json({ 
          error: 'Payment verification failed',
          reason: verified.reason,
        });
        return;
      }

      // Payment verified - attach to request and continue
      req.paymentProof = verified;
      
      // Also store request ID for tracking
      res.setHeader('X-Request-Id', requestId);
      
      logger.debug('Payment verified', { agentId, txHash, amount: verified.amount });
      
      next();

    } catch (error) {
      logger.error('x402 middleware error', { agentId, error });
      res.status(500).json({ error: 'Payment processing error' });
    }
  };
}

// Middleware to check payment but not require it (for optional paid features)
export function x402OptionalMiddleware(pricingFn: PricingFunction) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const paymentHeader = req.headers['x-payment'] as string;
    
    if (!paymentHeader) {
      // No payment - continue without proof
      next();
      return;
    }

    const agentId = req.params.agentId || req.params.id;
    const requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();

    try {
      const [network, txHash] = paymentHeader.split(':');
      
      if (network !== 'stellar' || !txHash) {
        next();
        return;
      }

      const price = await pricingFn(agentId);
      const verified = await verifyPayment(txHash, {
        expectedAmount: price,
        expectedDest: config.platformWalletAddress,
        memo: requestId.slice(0, 28),
      });

      if (verified.ok) {
        req.paymentProof = verified;
      }

      next();
    } catch {
      // On error, continue without payment proof
      next();
    }
  };
}

export default x402Middleware;
