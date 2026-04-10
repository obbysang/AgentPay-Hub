import StellarSdk from '@stellar/stellar-sdk';
import { db } from '../lib/db.js';
import { 
  loadAccount, 
  getUSDCBalance, 
  fundWithFriendbot,
  createPaymentTransaction,
  submitTransaction,
  server
} from '../lib/stellar.js';
import { writeAgentSecret, readAgentSecret } from '../lib/vault.js';
import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';

export interface WalletInfo {
  publicKey: string;
  usdcBalance: number;
  xlmBalance: number;
}

export interface WalletTransaction {
  txHash: string;
  type: 'incoming' | 'outgoing';
  amount: string;
  asset: string;
  counterparty: string;
  createdAt: string;
}

export async function provisionAgentWallet(agentId: string): Promise<string> {
  try {
    // Generate new keypair
    const keypair = StellarSdk.Keypair.random();
    const publicKey = keypair.publicKey();
    const secretKey = keypair.secret();

    // Store secret in Vault
    await writeAgentSecret(agentId, secretKey);

    // Fund with XLM for base reserve (testnet friendbot / mainnet sponsor)
    if (config.horizonUrl.includes('testnet')) {
      await fundWithFriendbot(publicKey);
    } else {
      // For mainnet, you'd need a sponsor mechanism
      logger.warn('Mainnet wallet funding requires sponsor - manual funding needed', { publicKey });
    }

    // Update agent record with public key
    await db.agent.update({
      where: { id: agentId },
      data: { stellarAddress: publicKey },
    });

    logger.info('Agent wallet provisioned', { agentId, publicKey });
    return publicKey;

  } catch (error) {
    logger.error('Failed to provision agent wallet', { agentId, error });
    throw new Error('Failed to provision wallet');
  }
}

export async function getWalletBalance(stellarAddress: string): Promise<WalletInfo> {
  try {
    const account = await loadAccount(stellarAddress);
    const usdcBalance = await getUSDCBalance(stellarAddress);
    const xlmBalance = parseFloat(account.balances.find(
      (b): b is { balance: string; asset_type: string } => 
        b.asset_type === 'native'
    )?.balance || '0');

    return {
      publicKey: stellarAddress,
      usdcBalance,
      xlmBalance,
    };
  } catch (error) {
    logger.error('Failed to get wallet balance', { stellarAddress, error });
    throw new Error('Failed to retrieve wallet balance');
  }
}

export async function withdrawEarnings(
  agentId: string,
  destinationAddress: string,
  amount: string
): Promise<{ txHash: string }> {
  try {
    // Get agent's secret key from Vault
    const secretKey = await readAgentSecret(agentId);
    const keypair = StellarSdk.Keypair.fromSecret(secretKey);
    const publicKey = keypair.publicKey();

    // Load account
    const account = await loadAccount(publicKey);

    // Create payment transaction
    const transaction = createPaymentTransaction(
      account,
      destinationAddress,
      amount
    );

    // Sign and submit
    transaction.sign(keypair);
    const result = await submitTransaction(transaction);

    logger.info('Earnings withdrawn', {
      agentId,
      destination: destinationAddress,
      amount,
      txHash: result.hash,
    });

    return { txHash: result.hash };

  } catch (error) {
    logger.error('Failed to withdraw earnings', { agentId, destinationAddress, amount, error });
    throw new Error('Failed to withdraw earnings');
  }
}

export async function getWalletTransactions(
  stellarAddress: string,
  limit = 20
): Promise<WalletTransaction[]> {
  try {
    const payments = await server
      .payments()
      .forAccount(stellarAddress)
      .limit(limit)
      .order('desc')
      .call();

    return payments.records.map((payment): WalletTransaction => {
      const isIncoming = payment.to === stellarAddress;
      return {
        txHash: payment.transaction_hash,
        type: isIncoming ? 'incoming' : 'outgoing',
        amount: payment.amount,
        asset: payment.asset_code || 'XLM',
        counterparty: isIncoming ? payment.from : payment.to,
        createdAt: payment.created_at,
      };
    });

  } catch (error) {
    logger.error('Failed to get wallet transactions', { stellarAddress, error });
    return [];
  }
}

export async function getAgentWallet(agentId: string): Promise<WalletInfo | null> {
  try {
    const agent = await db.agent.findUnique({
      where: { id: agentId },
      select: { stellarAddress: true },
    });

    if (!agent?.stellarAddress) {
      return null;
    }

    return getWalletBalance(agent.stellarAddress);
  } catch (error) {
    logger.error('Failed to get agent wallet', { agentId, error });
    return null;
  }
}

export async function rotateAgentKey(agentId: string): Promise<string> {
  try {
    // Generate new keypair
    const keypair = StellarSdk.Keypair.random();
    const newPublicKey = keypair.publicKey();
    const newSecretKey = keypair.secret();

    // Get current wallet info
    const agent = await db.agent.findUnique({
      where: { id: agentId },
      select: { stellarAddress: true },
    });

    if (!agent?.stellarAddress) {
      throw new Error('Agent wallet not found');
    }

    // Transfer funds from old wallet to new wallet
    const oldSecretKey = await readAgentSecret(agentId);
    const oldKeypair = StellarSdk.Keypair.fromSecret(oldSecretKey);
    const oldAccount = await loadAccount(agent.stellarAddress);

    const balance = await getUSDCBalance(agent.stellarAddress);
    if (balance > 0) {
      const transferTx = createPaymentTransaction(
        oldAccount,
        newPublicKey,
        balance.toString()
      );
      transferTx.sign(oldKeypair);
      await submitTransaction(transferTx);
    }

    // Update Vault with new secret
    await writeAgentSecret(agentId, newSecretKey);

    // Update agent record
    await db.agent.update({
      where: { id: agentId },
      data: { stellarAddress: newPublicKey },
    });

    // Delete old key from Vault (it's now in archive or deleted)
    // Note: In production, you might want to archive rather than delete

    logger.info('Agent wallet key rotated', { agentId, newPublicKey });
    return newPublicKey;

  } catch (error) {
    logger.error('Failed to rotate agent key', { agentId, error });
    throw new Error('Failed to rotate key');
  }
}

export default {
  provisionAgentWallet,
  getWalletBalance,
  withdrawEarnings,
  getWalletTransactions,
  getAgentWallet,
  rotateAgentKey,
};
