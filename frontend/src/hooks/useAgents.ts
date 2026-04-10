'use client';

import { useQuery, useMutation, useQueryClient, UseQueryResult } from 'react-query';
import { agentsApi } from '@/lib/api';
import { Agent, AgentExecutionResult } from '@/types';

interface ExecuteAgentParams {
  id: string;
  payload: unknown;
}

interface AgentFilters {
  category?: string;
  search?: string;
}

export function useAgents(params?: AgentFilters): UseQueryResult<Agent[], Error> {
  return useQuery(
    ['agents', params],
    () => agentsApi.list(params),
    {
      staleTime: 60_000, // 1 minute
    }
  );
}

export function useAgent(id: string): UseQueryResult<Agent, Error> {
  return useQuery(
    ['agent', id],
    () => agentsApi.get(id),
    {
      enabled: !!id,
      staleTime: 60_000,
    }
  );
}

export function useExecuteAgent(): ReturnType<typeof useMutation<AgentExecutionResult, Error, ExecuteAgentParams>> {
  const queryClient = useQueryClient();

  return useMutation<AgentExecutionResult, Error, ExecuteAgentParams>(
    ({ id, payload }) => agentsApi.execute(id, payload),
    {
      onSuccess: () => {
        // Invalidate agent list to update call counts
        queryClient.invalidateQueries(['agents']);
      },
    }
  );
}

export function useRegisterAgent(): ReturnType<typeof useMutation<Agent, Error, Partial<Agent>>> {
  const queryClient = useQueryClient();

  return useMutation<Agent, Error, Partial<Agent>>(
    (data) => agentsApi.register(data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['agents']);
      },
    }
  );
}
