import { config } from '../lib/config.js';
import { isTransactionUsed, markTransactionUsed } from '../lib/redis.js';
import { 
  getTransaction, 
  getTransactionOperations, 
  USDC_ASSET
} from '../lib/stellar.js';
import { logger } from '../lib/logger.js';
import { paymentVerificationDuration, paymentAttemptsTotal } from '../lib/metrics.js';
import { PaymentVerification } from '../types/index.js';

export interface PaymentVerificationParams {
  expectedAmount: number | string;
  expectedDest: string;
  memo?: string;
  maxAgeMinutes?: number;
}

export async function verifyPayment(
  txHash: string,
  params: PaymentVerificationParams
): Promise<PaymentVerification> {
  const startTime = Date.now();
  
  try {
    // Prevent replay attacks - check cache first
    const used = await isTransactionUsed(txHash);
    if (used) {
      paymentAttemptsTotal.inc({ status: 'replay_rejected' });
      return { ok: false, reason: 'Transaction already used' };
    }

    // Get transaction details
    const tx = await getTransaction(txHash);
    if (!tx) {
      paymentAttemptsTotal.inc({ status: 'not_found' });
      return { ok: false, reason: 'Transaction not found' };
    }

    // Check transaction success
    if (!tx.successful) {
      paymentAttemptsTotal.inc({ status: 'failed' });
      return { ok: false, reason: 'Transaction failed' };
    }

    // Check transaction age
    const maxAgeMs = (params.maxAgeMinutes || 5) * 60 * 1000;
    const txAge = Date.now() - new Date(tx.created_at).getTime();
    if (txAge > maxAgeMs) {
      paymentAttemptsTotal.inc({ status: 'expired' });
      return { ok: false, reason: 'Transaction expired' };
    }

    // Verify memo if provided
    if (params.memo && tx.memo !== params.memo) {
      paymentAttemptsTotal.inc({ status: 'memo_mismatch' });
      return { ok: false, reason: 'Memo mismatch' };
    }

    // Get payment operations
    const operations = await getTransactionOperations(txHash);
    const expectedAmount = parseFloat(params.expectedAmount.toString());
    
    const payment = operations.find(op => 
      op.type === 'payment' &&
      op.to === params.expectedDest &&
      op.asset_code === 'USDC' &&
      op.asset_issuer === config.usdcIssuer &&
      parseFloat(op.amount) >= expectedAmount
    );

    if (!payment) {
      paymentAttemptsTotal.inc({ status: 'insufficient_payment' });
      return { ok: false, reason: 'Payment not found or insufficient amount' };
    }

    // Mark transaction as used (TTL = 24h)
    await markTransactionUsed(txHash, 86400);
    
    paymentAttemptsTotal.inc({ status: 'success' });
    
    const duration = (Date.now() - startTime) / 1000;
    paymentVerificationDuration.observe(duration);
    
    logger.info('Payment verified', { 
      txHash, 
      amount: payment.amount,
      destination: payment.to 
    });

    return { 
      ok: true, 
      txHash, 
      amount: payment.amount 
    };

  } catch (error) {
    const err = error as Error;
    logger.error('Payment verification error', { txHash, error: err.message });
    paymentAttemptsTotal.inc({ status: 'error' });
    return { ok: false, reason: `Verification error: ${err.message}` };
  }
}

export async function getPaymentStatus(txHash: string): Promise<{
  status: 'pending' | 'confirmed' | 'failed' | 'not_found';
  confirmations?: number;
}> {
  try {
    const tx = await getTransaction(txHash);
    if (!tx) {
      return { status: 'not_found' };
    }

    if (!tx.successful) {
      return { status: 'failed' };
    }

    // Get ledger info for confirmation count
    const ledgerResponse = await fetch(`${config.horizonUrl}/ledgers/${tx.ledger}`);
    const ledger = await ledgerResponse.json();
    
    const currentLedgerResponse = await fetch(`${config.horizonUrl}/ledgers?order=desc&limit=1`);
    const currentLedgerData = await currentLedgerResponse.json() as { _embedded: { records: Array<{ sequence: number }> } };
    const confirmations = currentLedgerData._embedded.records[0].sequence - ledger.sequence;

    return {
      status: 'confirmed',
      confirmations,
    };
  } catch (error) {
    logger.error('Failed to get payment status', { txHash, error });
    return { status: 'not_found' };
  }
}

export async function estimateTransactionFee(): Promise<string> {
  // Stellar base fee is typically 100 stroops (0.00001 XLM)
  // For USDC payments, we need to account for potential path payments
  return '0.00001';
}

export default {
  verifyPayment,
  getPaymentStatus,
  estimateTransactionFee,
};
