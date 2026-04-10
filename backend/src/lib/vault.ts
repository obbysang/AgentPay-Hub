import vault from 'node-vault';
import { config } from './config.js';
import { logger } from './logger.js';
import { isDevelopment } from './config.js';

// Initialize Vault client
let vaultClient: ReturnType<typeof vault> | null = null;

if (!isDevelopment()) {
  vaultClient = vault({
    apiVersion: 'v1',
    endpoint: config.vaultAddr,
    token: config.vaultToken,
  });
}

export interface AgentWallet {
  secretKey: string;
  publicKey: string;
}

// In-memory store for development (NOT for production)
const devSecretStore = new Map<string, string>();

export async function writeAgentSecret(agentId: string, secretKey: string): Promise<void> {
  if (isDevelopment()) {
    devSecretStore.set(agentId, secretKey);
    logger.info('Agent secret stored (dev mode)', { agentId });
    return;
  }

  if (!vaultClient) {
    throw new Error('Vault client not initialized');
  }

  try {
    await vaultClient.write(`secret/data/agents/${agentId}`, {
      data: { secretKey },
    });
    logger.info('Agent secret stored in Vault', { agentId });
  } catch (error) {
    logger.error('Failed to write agent secret to Vault', { agentId, error });
    throw new Error('Failed to store agent secret securely');
  }
}

export async function readAgentSecret(agentId: string): Promise<string> {
  if (isDevelopment()) {
    const secret = devSecretStore.get(agentId);
    if (!secret) {
      throw new Error('Secret key not found in dev store');
    }
    return secret;
  }

  if (!vaultClient) {
    throw new Error('Vault client not initialized');
  }

  try {
    const result = await vaultClient.read(`secret/data/agents/${agentId}`);
    const secretKey = result.data.data?.secretKey;
    if (!secretKey) {
      throw new Error('Secret key not found in Vault');
    }
    return secretKey;
  } catch (error) {
    logger.error('Failed to read agent secret from Vault', { agentId, error });
    throw new Error('Failed to retrieve agent secret');
  }
}

export async function deleteAgentSecret(agentId: string): Promise<void> {
  if (isDevelopment()) {
    devSecretStore.delete(agentId);
    logger.info('Agent secret deleted (dev mode)', { agentId });
    return;
  }

  if (!vaultClient) {
    throw new Error('Vault client not initialized');
  }

  try {
    await vaultClient.delete(`secret/data/agents/${agentId}`);
    logger.info('Agent secret deleted from Vault', { agentId });
  } catch (error) {
    logger.error('Failed to delete agent secret from Vault', { agentId, error });
    throw new Error('Failed to delete agent secret');
  }
}

// Verify Vault connection
export async function verifyVaultConnection(): Promise<boolean> {
  if (isDevelopment()) {
    return true;
  }

  if (!vaultClient) {
    return false;
  }

  try {
    const status = await vaultClient.status();
    logger.info('Vault connection verified', { 
      sealed: status.sealed,
      version: status.version 
    });
    return !status.sealed;
  } catch (error) {
    logger.error('Vault connection failed', { error });
    return false;
  }
}

export default vaultClient;
