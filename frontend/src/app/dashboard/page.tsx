'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useWallets, useWalletTransactions } from '@/hooks/useWallet';
import { formatUsdc, truncateAddress, formatDate } from '@/lib/utils';
import { getExplorerUrl } from '@/lib/stellar';
import { Loader2, Wallet, ArrowUpRight, ArrowDownLeft, Copy, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function DashboardPage(): JSX.Element {
  const { isAuthenticated } = useAuth();
  const { data: wallets, isLoading: walletsLoading, refetch } = useWallets();
  const [selectedWallet, setSelectedWallet] = useState<string | null>(null);
  
  const { data: transactions, isLoading: txLoading } = useWalletTransactions(
    selectedWallet || wallets?.[0]?.address || ''
  );

  const totalBalance = wallets?.reduce((sum, w) => sum + w.usdcBalance, 0) || 0;

  const copyAddress = (address: string): void => {
    void navigator.clipboard.writeText(address);
    toast.success('Address copied!');
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">
          Please sign in to view your dashboard
        </h1>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-white mb-8">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-brand-muted">Total USDC Balance</span>
            <button 
              onClick={() => refetch()}
              className="p-2 hover:bg-brand-border rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4 text-brand-muted" />
            </button>
          </div>
          <div className="text-3xl font-bold text-brand-green">
            {walletsLoading ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              formatUsdc(totalBalance)
            )}
          </div>
        </div>

        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <span className="text-brand-muted block mb-4">Active Wallets</span>
          <div className="text-3xl font-bold text-brand-cyan">
            {wallets?.length || 0}
          </div>
        </div>

        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <span className="text-brand-muted block mb-4">Total Transactions</span>
          <div className="text-3xl font-bold text-brand-purple">
            {transactions?.length || 0}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Wallets */}
        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Wallet className="w-5 h-5" />
            Your Wallets
          </h2>

          {walletsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-brand-cyan" />
            </div>
          ) : wallets?.length === 0 ? (
            <p className="text-brand-muted text-center py-8">
              No wallets yet. Create an agent to get a wallet.
            </p>
          ) : (
            <div className="space-y-3">
              {wallets?.map((wallet) => (
                <div
                  key={wallet.address}
                  onClick={() => setSelectedWallet(wallet.address)}
                  className={`
                    p-4 rounded-xl cursor-pointer transition-colors
                    ${selectedWallet === wallet.address
                      ? 'bg-brand-navy border border-brand-cyan'
                      : 'bg-brand-navy/50 hover:bg-brand-navy'
                    }
                  `}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-brand-muted capitalize">
                      {wallet.type} Wallet
                      {wallet.agentName && ` - ${wallet.agentName}`}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        copyAddress(wallet.address);
                      }}
                      className="p-1 hover:bg-brand-border rounded transition-colors"
                    >
                      <Copy className="w-4 h-4 text-brand-muted" />
                    </button>
                  </div>
                  <div className="font-mono text-sm text-white mb-2">
                    {truncateAddress(wallet.address, 12)}
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="text-brand-green">
                      {formatUsdc(wallet.usdcBalance)} USDC
                    </span>
                    <span className="text-brand-muted">
                      {wallet.xlmBalance.toFixed(2)} XLM
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Transactions */}
        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">
            Recent Transactions
          </h2>

          {txLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-brand-cyan" />
            </div>
          ) : transactions?.length === 0 ? (
            <p className="text-brand-muted text-center py-8">
              No transactions yet
            </p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {transactions?.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 bg-brand-navy/50 rounded-lg flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    {tx.type === 'incoming' ? (
                      <ArrowDownLeft className="w-5 h-5 text-brand-green" />
                    ) : (
                      <ArrowUpRight className="w-5 h-5 text-brand-pink" />
                    )}
                    <div>
                      <p className="text-sm text-white">
                        {tx.type === 'incoming' ? 'Received' : 'Sent'}
                      </p>
                      <p className="text-xs text-brand-muted">
                        {formatDate(tx.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-medium ${
                      tx.type === 'incoming' ? 'text-brand-green' : 'text-brand-pink'
                    }`}>
                      {tx.type === 'incoming' ? '+' : '-'}{parseFloat(tx.amount).toFixed(2)} {tx.asset}
                    </p>
                    <a
                      href={getExplorerUrl(tx.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-brand-cyan hover:underline"
                    >
                      View
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
