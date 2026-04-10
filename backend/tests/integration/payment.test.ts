import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import StellarSdk from '@stellar/stellar-sdk';
import { app } from '../../src/app.js';
import { config } from '../../src/lib/config.js';

// Test configuration - uses testnet
const TEST_HORIZON_URL = 'https://horizon-testnet.stellar.org';
const TEST_NETWORK_PASSPHRASE = 'Test SDF Network ; September 2015';

describe('x402 Payment Flow Integration', () => {
  let keypair: StellarSdk.Keypair;
  let requestId: string;
  let previousTxHash: string;

  beforeAll(async () => {
    // Generate test keypair
    keypair = StellarSdk.Keypair.random();
    
    // Fund with friendbot
    const response = await fetch(`https://friendbot.stellar.org?addr=${keypair.publicKey()}`);
    if (!response.ok) {
      console.warn('Friendbot funding failed, tests may fail');
    }
    
    // Wait for funding to settle
    await new Promise(resolve => setTimeout(resolve, 5000));
  });

  it('should return 402 without payment header', async () => {
    const res = await request(app)
      .post('/api/agents/summarise-agent/execute')
      .send({ text: 'Hello world' });

    expect(res.status).toBe(402);
    expect(res.body.error).toBe('Payment Required');
    expect(res.body.payment).toBeDefined();
    expect(res.body.payment.network).toBe('stellar');
    expect(res.body.payment.asset).toBe('USDC');
    expect(res.body.payment.amount).toBeDefined();
    expect(res.body.payment.destination).toBeDefined();
    expect(res.body.payment.expiry).toBeDefined();
  });

  it('should reject invalid payment header format', async () => {
    const res = await request(app)
      .post('/api/agents/summarise-agent/execute')
      .set('X-Payment', 'invalid-format')
      .send({ text: 'Hello world' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid payment header');
  });

  it('should reject payment for non-existent agent', async () => {
    const res = await request(app)
      .post('/api/agents/non-existent-agent/execute')
      .set('X-Payment', 'stellar:abc123')
      .send({ text: 'Hello world' });

    expect(res.status).toBe(404);
  });

  // Note: Full payment verification test requires:
  // 1. A funded testnet account with USDC
  // 2. Creating and submitting a real payment transaction
  // This is skipped in CI but can be run locally with proper setup
  it.skip('should execute successfully with valid payment', async () => {
    requestId = crypto.randomUUID();
    
    // This would require setting up USDC trustline and payment
    // For now, this is a placeholder showing the test structure
    
    const res = await request(app)
      .post('/api/agents/summarise-agent/execute')
      .set('X-Payment', 'stellar:valid_tx_hash_here')
      .set('X-Request-Id', requestId)
      .send({ text: 'Hello world' });

    expect(res.status).toBe(200);
    expect(res.body.result).toBeDefined();
    expect(res.body.txHash).toBeDefined();
    expect(res.body.agentId).toBe('summarise-agent');
    expect(res.body.processingMs).toBeGreaterThan(0);
  });

  it.skip('should reject replay of same tx hash', async () => {
    // This test requires a successful payment first
    const res = await request(app)
      .post('/api/agents/summarise-agent/execute')
      .set('X-Payment', `stellar:${previousTxHash}`)
      .set('X-Request-Id', crypto.randomUUID())
      .send({ text: 'Hello again' });

    expect(res.status).toBe(402);
    expect(res.body.error).toMatch(/already used/);
  });
});

describe('Agent Listing', () => {
  it('should list all agents', async () => {
    const res = await request(app)
      .get('/api/agents');

    expect(res.status).toBe(200);
    expect(res.body.agents).toBeDefined();
    expect(Array.isArray(res.body.agents)).toBe(true);
    expect(res.body.agents.length).toBeGreaterThan(0);
  });

  it('should get agent details', async () => {
    const res = await request(app)
      .get('/api/agents/summarise-agent');

    expect(res.status).toBe(200);
    expect(res.body.agent).toBeDefined();
    expect(res.body.agent.slug).toBe('summarise-agent');
  });

  it('should return 404 for non-existent agent', async () => {
    const res = await request(app)
      .get('/api/agents/non-existent-agent');

    expect(res.status).toBe(404);
  });
});

describe('Health Check', () => {
  it('should return health status', async () => {
    const res = await request(app)
      .get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBeDefined();
    expect(res.body.checks).toBeDefined();
  });

  it('should return ready status', async () => {
    const res = await request(app)
      .get('/health/ready');

    expect(res.status).toBe(200);
    expect(res.body.ready).toBe(true);
  });

  it('should return live status', async () => {
    const res = await request(app)
      .get('/health/live');

    expect(res.status).toBe(200);
    expect(res.body.alive).toBe(true);
  });
});
