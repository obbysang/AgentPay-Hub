import { Decimal } from '@prisma/client/runtime/library';

// User Types
export interface User {
  id: string;
  email: string;
  stellarAddress?: string;
  apiKeyHash?: string;
  role: 'consumer' | 'developer' | 'admin';
  createdAt: Date;
}

// Agent Types
export interface Agent {
  id: string;
  ownerId: string;
  slug: string;
  name: string;
  description?: string;
  category?: string;
  priceUsdc: Decimal;
  stellarAddress: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  active: boolean;
  totalCalls: bigint;
  successRate?: Decimal;
  modelProvider: 'anthropic' | 'openai';
  systemPrompt?: string;
  createdAt: Date;
}

export interface AgentManifest {
  id: string;
  name: string;
  description: string;
  priceUsdc: number;
  inputSchema: object;
  outputSchema: object;
  category?: string;
}

// Transaction Types
export interface Transaction {
  id: string;
  agentId: string;
  callerId?: string;
  callerAgentId?: string;
  txHash: string;
  amountUsdc: Decimal;
  status: 'pending' | 'confirmed' | 'failed';
  payloadHash?: string;
  resultHash?: string;
  requestId?: string;
  createdAt: Date;
}

// Payment Types
export interface PaymentRequest {
  network: 'stellar';
  asset: 'USDC';
  amount: string;
  destination: string;
  memo?: string;
  expiry: number;
}

export interface PaymentVerification {
  ok: boolean;
  txHash?: string;
  amount?: string;
  reason?: string;
}

export interface X402PaymentHeader {
  network: string;
  amount: string;
  destination: string;
  memo?: string;
}

// Workflow Types
export interface WorkflowStep {
  id: string;
  agent: string;
  input: Record<string, string>;
  dependsOn?: string[];
}

export interface WorkflowDefinition {
  id: string;
  steps: WorkflowStep[];
  totalEstimatedCost: string;
}

export interface Workflow {
  id: string;
  name: string;
  ownerId: string;
  definition: WorkflowDefinition;
  createdAt: Date;
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  status: 'running' | 'completed' | 'failed';
  totalSpent?: Decimal;
  result?: unknown;
  startedAt: Date;
  completedAt?: Date;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AgentExecutionResponse {
  result: unknown;
  txHash: string;
  agentId: string;
  processingMs: number;
}

// JWT Types
export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

// Config Types
export interface AppConfig {
  nodeEnv: string;
  port: number;
  frontendUrl: string;
  databaseUrl: string;
  redisUrl: string;
  horizonUrl: string;
  stellarNetworkPassphrase: string;
  usdcIssuer: string;
  platformWalletAddress: string;
  vaultAddr: string;
  vaultToken: string;
  anthropicApiKey: string;
  openaiApiKey?: string;
  jwtSecret: string;
  jwtExpiry: string;
}

// Stellar Types
export interface PaymentOperation {
  id: string;
  type: string;
  from: string;
  to: string;
  amount: string;
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
}

export interface TransactionDetails {
  id: string;
  hash: string;
  ledger: number;
  successful: boolean;
  memo?: string;
  source_account: string;
  created_at: string;
}

// AI Types
export interface AIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AIResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model: string;
}

// Agent Execution Types
export interface ExecutionContext {
  agentId: string;
  payload: Record<string, unknown>;
  txHash: string;
  callerId?: string;
}

export interface AgentCallResult {
  success: boolean;
  data?: unknown;
  error?: string;
  txHash?: string;
}

// Wallet Types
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

// Rate Limit Types
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}
