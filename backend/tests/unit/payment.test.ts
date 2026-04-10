import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { verifyPayment } from '../../src/services/paymentService.js';
import * as redisModule from '../../src/lib/redis.js';
import * as stellarModule from '../../src/lib/stellar.js';

// Mock dependencies
vi.mock('../../src/lib/redis.js', () => ({
  isTransactionUsed: vi.fn(),
  markTransactionUsed: vi.fn(),
}));

vi.mock('../../src/lib/stellar.js', () => ({
  getTransaction: vi.fn(),
  getTransactionOperations: vi.fn(),
}));

describe('Payment Verification', () => {
  const mockTxHash = 'abc123def456';
  const mockParams = {
    expectedAmount: '0.02',
    expectedDest: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWH2',
    memo: 'test-memo-123',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should reject already used transactions', async () => {
    vi.mocked(redisModule.isTransactionUsed).mockResolvedValue(true);

    const result = await verifyPayment(mockTxHash, mockParams);

    expect(result.ok).toBe(false);
    expect(result.reason).toContain('already used');
  });

  it('should reject non-existent transactions', async () => {
    vi.mocked(redisModule.isTransactionUsed).mockResolvedValue(false);
    vi.mocked(stellarModule.getTransaction).mockResolvedValue(null);

    const result = await verifyPayment(mockTxHash, mockParams);

    expect(result.ok).toBe(false);
    expect(result.reason).toContain('not found');
  });

  it('should reject failed transactions', async () => {
    vi.mocked(redisModule.isTransactionUsed).mockResolvedValue(false);
    vi.mocked(stellarModule.getTransaction).mockResolvedValue({
      id: mockTxHash,
      hash: mockTxHash,
      ledger: 12345,
      successful: false,
    } as any);

    const result = await verifyPayment(mockTxHash, mockParams);

    expect(result.ok).toBe(false);
    expect(result.reason).toContain('failed');
  });

  it('should reject transactions with insufficient amount', async () => {
    vi.mocked(redisModule.isTransactionUsed).mockResolvedValue(false);
    vi.mocked(stellarModule.getTransaction).mockResolvedValue({
      id: mockTxHash,
      hash: mockTxHash,
      ledger: 12345,
      successful: true,
      created_at: new Date().toISOString(),
      memo: mockParams.memo,
    } as any);
    
    vi.mocked(stellarModule.getTransactionOperations).mockResolvedValue([
      {
        id: 'op1',
        type: 'payment',
        from: 'GXXX',
        to: mockParams.expectedDest,
        amount: '0.01', // Less than expected
        asset_code: 'USDC',
        asset_issuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
      },
    ] as any);

    const result = await verifyPayment(mockTxHash, mockParams);

    expect(result.ok).toBe(false);
    expect(result.reason).toContain('not found or insufficient');
  });

  it('should reject transactions with memo mismatch', async () => {
    vi.mocked(redisModule.isTransactionUsed).mockResolvedValue(false);
    vi.mocked(stellarModule.getTransaction).mockResolvedValue({
      id: mockTxHash,
      hash: mockTxHash,
      ledger: 12345,
      successful: true,
      created_at: new Date().toISOString(),
      memo: 'wrong-memo',
    } as any);

    const result = await verifyPayment(mockTxHash, mockParams);

    expect(result.ok).toBe(false);
    expect(result.reason).toContain('Memo mismatch');
  });

  it('should accept valid payments', async () => {
    vi.mocked(redisModule.isTransactionUsed).mockResolvedValue(false);
    vi.mocked(stellarModule.getTransaction).mockResolvedValue({
      id: mockTxHash,
      hash: mockTxHash,
      ledger: 12345,
      successful: true,
      created_at: new Date().toISOString(),
      memo: mockParams.memo,
    } as any);
    
    vi.mocked(stellarModule.getTransactionOperations).mockResolvedValue([
      {
        id: 'op1',
        type: 'payment',
        from: 'GXXX',
        to: mockParams.expectedDest,
        amount: '0.05', // More than expected
        asset_code: 'USDC',
        asset_issuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
      },
    ] as any);

    const result = await verifyPayment(mockTxHash, mockParams);

    expect(result.ok).toBe(true);
    expect(result.txHash).toBe(mockTxHash);
    expect(result.amount).toBe('0.05');
    expect(redisModule.markTransactionUsed).toHaveBeenCalledWith(mockTxHash, 86400);
  });
});
