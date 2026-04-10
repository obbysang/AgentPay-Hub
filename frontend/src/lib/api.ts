import axios, { AxiosError, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import { 
  Agent, 
  AgentExecutionResult, 
  PaymentRequest, 
  Wallet, 
  WalletTransaction, 
  User, 
  Workflow,
  WorkflowDefinition 
} from '@/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Agents API
export const agentsApi = {
  list: async (params?: { category?: string; search?: string }): Promise<Agent[]> => {
    const response = await api.get('/agents', { params });
    return response.data.agents;
  },

  get: async (id: string): Promise<Agent> => {
    const response = await api.get(`/agents/${id}`);
    return response.data.agent;
  },

  execute: async (id: string, payload: unknown): Promise<AgentExecutionResult> => {
    const response = await api.post(`/agents/${id}/execute`, payload);
    return response.data;
  },

  register: async (data: Partial<Agent>): Promise<Agent> => {
    const response = await api.post('/agents/register', data);
    return response.data.agent;
  },
};

// Wallet API
export const walletApi = {
  getBalance: async (address: string): Promise<Omit<Wallet, 'type' | 'agentId' | 'agentSlug' | 'agentName'>> => {
    const response = await api.get(`/wallet/${address}/balance`);
    return response.data;
  },

  getMyWallets: async (): Promise<Wallet[]> => {
    const response = await api.get('/wallet');
    return response.data.wallets;
  },

  getTransactions: async (address: string): Promise<WalletTransaction[]> => {
    const response = await api.get(`/wallet/${address}/transactions`);
    return response.data.transactions;
  },

  withdraw: async (agentId: string, destinationAddress: string, amount: string): Promise<{ txHash: string }> => {
    const response = await api.post('/wallet/withdraw', { agentId, destinationAddress, amount });
    return response.data;
  },
};

// Auth API
export const authApi = {
  login: async (email: string): Promise<{ token: string; user: User }> => {
    const response = await api.post('/auth/login', { email });
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
    }
  },

  getMe: async (): Promise<User> => {
    const response = await api.get('/auth/me');
    return response.data.user;
  },

  generateApiKey: async (): Promise<{ apiKey: string }> => {
    const response = await api.post('/auth/api-key');
    return response.data;
  },
};

// Workflow API
export const workflowApi = {
  list: async (): Promise<Workflow[]> => {
    const response = await api.get('/workflows');
    return response.data.workflows;
  },

  create: async (data: { name: string; definition: WorkflowDefinition }): Promise<Workflow> => {
    const response = await api.post('/workflows', data);
    return response.data.workflow;
  },

  run: async (id: string, inputs?: Record<string, unknown>): Promise<{ runId: string }> => {
    const response = await api.post(`/workflows/${id}/run`, { inputs });
    return response.data;
  },
};

// Health check
export const healthApi = {
  check: async (): Promise<{ status: string; checks: Record<string, boolean> }> => {
    const response = await axios.get(`${API_URL}/health`);
    return response.data;
  },
};

export { api };
export default api;
