export interface Agent {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  priceUsdc: number;
  totalCalls: bigint;
  successRate: number | null;
  inputSchema?: object;
  outputSchema?: object;
  builtIn?: boolean;
}

export interface AgentExecutionResult {
  result: unknown;
  txHash: string;
  agentId: string;
  processingMs: number;
}

export interface PaymentRequest {
  network: 'stellar';
  asset: 'USDC';
  amount: string;
  destination: string;
  memo?: string;
  expiry: number;
}

export interface Wallet {
  type: 'personal' | 'agent';
  address: string;
  usdcBalance: number;
  xlmBalance: number;
  agentId?: string;
  agentSlug?: string;
  agentName?: string;
}

export interface WalletTransaction {
  id: string;
  txHash: string;
  type: 'incoming' | 'outgoing';
  amount: string;
  asset: string;
  counterparty: string;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  role: string;
  stellarAddress?: string;
}

export interface Workflow {
  id: string;
  name: string;
  definition: WorkflowDefinition;
  createdAt: string;
}

export interface WorkflowStep {
  id: string;
  agent: string;
  input: Record<string, string>;
  dependsOn?: string[];
}

export interface WorkflowDefinition {
  id?: string;
  steps: WorkflowStep[];
  totalEstimatedCost?: string;
}

export interface ApiError {
  response?: {
    data?: {
      error?: string;
      payment?: PaymentRequest;
    };
    status?: number;
  };
  message: string;
}
