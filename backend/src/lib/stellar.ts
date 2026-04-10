import StellarSdk from '@stellar/stellar-sdk';
import { config } from './config.js';
import { logger } from './logger.js';
import { PaymentOperation, TransactionDetails } from '../types/index.js';

// Initialize Horizon server
export const server = new StellarSdk.Horizon.Server(config.horizonUrl);

// USDC Asset
export const USDC_ASSET = new StellarSdk.Asset('USDC', config.usdcIssuer);

export async function loadAccount(publicKey: string): Promise<StellarSdk.AccountResponse> {
  try {
    return await server.loadAccount(publicKey);
  } catch (error) {
    logger.error('Failed to load Stellar account', { publicKey, error });
    throw error;
  }
}

export async function getTransaction(txHash: string): Promise<TransactionDetails | null> {
  try {
    const tx = await server.transactions().transaction(txHash).call();
    return {
      id: tx.id,
      hash: tx.hash,
      ledger: tx.ledger,
      successful: tx.successful,
      memo: tx.memo,
      source_account: tx.source_account,
      created_at: tx.created_at,
    };
  } catch (error) {
    logger.error('Failed to get transaction', { txHash, error });
    return null;
  }
}

export async function getTransactionOperations(txHash: string): Promise<PaymentOperation[]> {
  try {
    const operations = await server.operations().forTransaction(txHash).call();
    return operations.records.filter((op): op is PaymentOperation => 
      op.type === 'payment'
    );
  } catch (error) {
    logger.error('Failed to get transaction operations', { txHash, error });
    return [];
  }
}

export async function getUSDCBalance(publicKey: string): Promise<number> {
  try {
    const account = await loadAccount(publicKey);
    const usdcBalance = account.balances.find(
      (b): b is { balance: string; asset_code: string; asset_issuer: string } => 
        'asset_code' in b && 
        b.asset_code === 'USDC' && 
        'asset_issuer' in b &&
        b.asset_issuer === config.usdcIssuer
    );
    return usdcBalance ? parseFloat(usdcBalance.balance) : 0;
  } catch (error) {
    logger.error('Failed to get USDC balance', { publicKey, error });
    return 0;
  }
}

export async function submitTransaction(
  transaction: StellarSdk.Transaction
): Promise<{ hash: string; ledger: number }> {
  try {
    const result = await server.submitTransaction(transaction);
    logger.info('Transaction submitted', { 
      hash: result.hash, 
      ledger: result.ledger 
    });
    return {
      hash: result.hash,
      ledger: result.ledger,
    };
  } catch (error) {
    logger.error('Failed to submit transaction', { error });
    throw error;
  }
}

export function createPaymentTransaction(
  sourceAccount: StellarSdk.AccountResponse,
  destination: string,
  amount: string,
  memo?: string
): StellarSdk.Transaction {
  const builder = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: config.stellarNetworkPassphrase,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination,
        asset: USDC_ASSET,
        amount,
      })
    )
    .setTimeout(60);

  if (memo) {
    builder.addMemo(StellarSdk.Memo.text(memo.slice(0, 28)));
  }

  return builder.build();
}

export function validatePublicKey(publicKey: string): boolean {
  return StellarSdk.StrKey.isValidEd25519PublicKey(publicKey);
}

export function validateSecretKey(secretKey: string): boolean {
  return StellarSdk.StrKey.isValidEd25519SecretSeed(secretKey);
}

// Fund account with friendbot (testnet only)
export async function fundWithFriendbot(publicKey: string): Promise<boolean> {
  if (config.horizonUrl.includes('mainnet')) {
    logger.warn('Friendbot not available on mainnet');
    return false;
  }

  try {
    const response = await fetch(`https://friendbot.stellar.org?addr=${publicKey}`);
    if (response.ok) {
      logger.info('Account funded with friendbot', { publicKey });
      return true;
    }
    return false;
  } catch (error) {
    logger.error('Failed to fund with friendbot', { publicKey, error });
    return false;
  }
}

export default {
  server,
  USDC_ASSET,
  loadAccount,
  getTransaction,
  getTransactionOperations,
  getUSDCBalance,
  submitTransaction,
  createPaymentTransaction,
  validatePublicKey,
  validateSecretKey,
  fundWithFriendbot,
};
