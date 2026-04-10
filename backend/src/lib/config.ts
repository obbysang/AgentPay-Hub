import dotenv from 'dotenv';
import { AppConfig } from '../types/index.js';

dotenv.config();

function getEnvVar(name: string, required = true): string {
  const value = process.env[name];
  if (required && !value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value || '';
}

export const config: AppConfig = {
  nodeEnv: getEnvVar('NODE_ENV', false) || 'development',
  port: parseInt(getEnvVar('PORT', false) || '8080', 10),
  frontendUrl: getEnvVar('FRONTEND_URL', false) || 'http://localhost:3000',
  databaseUrl: getEnvVar('DATABASE_URL'),
  redisUrl: getEnvVar('REDIS_URL'),
  horizonUrl: getEnvVar('HORIZON_URL'),
  stellarNetworkPassphrase: getEnvVar('STELLAR_NETWORK_PASSPHRASE'),
  usdcIssuer: getEnvVar('USDC_ISSUER'),
  platformWalletAddress: getEnvVar('PLATFORM_WALLET_ADDRESS'),
  vaultAddr: getEnvVar('VAULT_ADDR'),
  vaultToken: getEnvVar('VAULT_TOKEN'),
  anthropicApiKey: getEnvVar('ANTHROPIC_API_KEY'),
  openaiApiKey: getEnvVar('OPENAI_API_KEY', false),
  jwtSecret: getEnvVar('JWT_SECRET'),
  jwtExpiry: getEnvVar('JWT_EXPIRY', false) || '15m',
};

export function isDevelopment(): boolean {
  return config.nodeEnv === 'development';
}

export function isProduction(): boolean {
  return config.nodeEnv === 'production';
}
