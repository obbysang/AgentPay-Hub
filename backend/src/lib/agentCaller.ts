import StellarSdk from '@stellar/stellar-sdk';
import { readAgentSecret } from './vault.js';
import { config } from './config.js';
import { logger } from './logger.js';
import { 
  loadAccount, 
  createPaymentTransaction, 
  submitTransaction
} from './stellar.js';
import { PaymentRequest, AgentCallResult } from '../types/index.js';

export async function callAgent(
  callerAgentId: string,
  targetUrl: string,
  payload: Record<string, unknown>
): Promise<AgentCallResult> {
  const requestId = crypto.randomUUID();
  
  try {
    // First attempt without payment
    let response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-Id': requestId,
        'X-Agent-Caller': callerAgentId,
      },
      body: JSON.stringify(payload),
    });

    // If 402 Payment Required, handle payment
    if (response.status === 402) {
      const errorData = await response.json() as { payment?: PaymentRequest };
      const payment = errorData.payment;

      if (!payment) {
        return { 
          success: false, 
          error: 'Payment required but no payment details provided' 
        };
      }

      // Submit payment
      const txHash = await submitAgentPayment(callerAgentId, payment, requestId);

      // Retry with payment proof
      response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Payment': `stellar:${txHash}`,
          'X-Request-Id': requestId,
          'X-Agent-Caller': callerAgentId,
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = await response.json();
        return { 
          success: true, 
          data,
          txHash 
        };
      }

      const errorText = await response.text();
      return { 
        success: false, 
        error: `Agent call failed after payment: ${errorText}`,
        txHash 
      };
    }

    if (response.ok) {
      const data = await response.json();
      return { success: true, data };
    }

    const errorText = await response.text();
    return { success: false, error: `Agent call failed: ${errorText}` };

  } catch (error) {
    const err = error as Error;
    logger.error('Agent call error', { 
      callerAgentId, 
      targetUrl, 
      error: err.message 
    });
    return { success: false, error: err.message };
  }
}

async function submitAgentPayment(
  callerAgentId: string,
  payment: PaymentRequest,
  memo: string
): Promise<string> {
  try {
    // Get agent's secret key from Vault
    const secretKey = await readAgentSecret(callerAgentId);
    const keypair = StellarSdk.Keypair.fromSecret(secretKey);
    const publicKey = keypair.publicKey();

    // Load account
    const account = await loadAccount(publicKey);

    // Create payment transaction
    const transaction = createPaymentTransaction(
      account,
      payment.destination,
      payment.amount,
      memo
    );

    // Sign transaction
    transaction.sign(keypair);

    // Submit to network
    const result = await submitTransaction(transaction);

    logger.info('Agent payment submitted', {
      callerAgentId,
      destination: payment.destination,
      amount: payment.amount,
      txHash: result.hash,
    });

    return result.hash;

  } catch (error) {
    logger.error('Agent payment failed', { 
      callerAgentId, 
      payment, 
      error 
    });
    throw new Error(`Payment submission failed: ${(error as Error).message}`);
  }
}

export async function executeAgentWorkflow(
  callerAgentId: string,
  steps: Array<{
    agentSlug: string;
    input: Record<string, unknown>;
  }>
): Promise<AgentCallResult[]> {
  const results: AgentCallResult[] = [];

  for (const step of steps) {
    const targetUrl = `${config.frontendUrl}/api/agents/${step.agentSlug}/execute`;
    const result = await callAgent(callerAgentId, targetUrl, step.input);
    results.push(result);

    // If a step fails, stop the workflow
    if (!result.success) {
      logger.error('Workflow step failed', {
        callerAgentId,
        step: step.agentSlug,
        error: result.error,
      });
      break;
    }
  }

  return results;
}

export default {
  callAgent,
  executeAgentWorkflow,
};
