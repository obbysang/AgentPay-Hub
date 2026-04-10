'use client';

import { useQuery, useMutation, useQueryClient, UseQueryResult } from 'react-query';
import { walletApi } from '@/lib/api';
import { getBalance } from '@/lib/stellar';
import { Wallet, WalletTransaction } from '@/types';

interface BalanceResult {
  publicKey: string;
  usdcBalance: number;
  xlmBalance: number;
}

interface WithdrawParams {
  agentId: string;
  destinationAddress: string;
  amount: string;
}

export function useWallets(): UseQueryResult<Wallet[], Error> {
  return useQuery('wallets', () => walletApi.getMyWallets(), {
    staleTime: 30_000,
  });
}

export function useWalletBalance(address: string): UseQueryResult<BalanceResult, Error> {
  return useQuery(
    ['wallet-balance', address],
    () => walletApi.getBalance(address),
    {
      enabled: !!address,
      refetchInterval: 10_000, // Refetch every 10 seconds
    }
  );
}

export function useExternalWalletBalance(address: string): UseQueryResult<{ xlm: number; usdc: number }, Error> {
  return useQuery(
    ['external-balance', address],
    () => getBalance(address),
    {
      enabled: !!address,
      refetchInterval: 10_000,
    }
  );
}

export function useWalletTransactions(address: string): UseQueryResult<WalletTransaction[], Error> {
  return useQuery(
    ['wallet-transactions', address],
    () => walletApi.getTransactions(address),
    {
      enabled: !!address,
      staleTime: 30_000,
    }
  );
}

export function useWithdraw(): ReturnType<typeof useMutation<{ txHash: string }, Error, WithdrawParams>> {
  const queryClient = useQueryClient();

  return useMutation<{ txHash: string }, Error, WithdrawParams>(
    ({ agentId, destinationAddress, amount }) => 
      walletApi.withdraw(agentId, destinationAddress, amount),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('wallets');
      },
    }
  );
}
