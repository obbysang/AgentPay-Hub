'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useAgent, useExecuteAgent } from '@/hooks/useAgents';
import { PaymentRequest, AgentExecutionResult, ApiError } from '@/types';
import { PaymentModal } from '@/components/PaymentModal';
import { formatUsdc, getCategoryColor } from '@/lib/utils';
import { Loader2, Play, ArrowLeft, Shield, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function AgentDetailPage(): JSX.Element {
  const { id } = useParams();
  const { data: agent, isLoading } = useAgent(id as string);
  const executeMutation = useExecuteAgent();
  
  const [payload, setPayload] = useState('{}');
  const [payment, setPayment] = useState<PaymentRequest | null>(null);
  const [result, setResult] = useState<AgentExecutionResult | null>(null);
  const [executing, setExecuting] = useState(false);

  const handleExecute = async (): Promise<void> => {
    if (!agent) return;

    setExecuting(true);
    setResult(null);

    try {
      let parsedPayload: unknown;
      try {
        parsedPayload = JSON.parse(payload);
      } catch {
        toast.error('Invalid JSON payload');
        setExecuting(false);
        return;
      }

      const response = await executeMutation.mutateAsync({
        id: agent.slug,
        payload: parsedPayload,
      });

      setResult(response);
      toast.success('Agent executed successfully!');
    } catch (error) {
      const apiError = error as ApiError;
      if (apiError.response?.status === 402) {
        // Payment required
        setPayment(apiError.response.data?.payment || null);
      } else {
        toast.error(apiError.response?.data?.error || 'Execution failed');
      }
    } finally {
      setExecuting(false);
    }
  };

  const handlePaymentSuccess = (txHash: string): void => {
    setPayment(null);
    // Retry execution with payment
    void handleExecute();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-brand-cyan" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-white mb-4">Agent not found</h1>
        <Link href="/" className="text-brand-cyan hover:underline">
          Back to marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Back Link */}
      <Link 
        href="/"
        className="inline-flex items-center gap-2 text-brand-muted hover:text-white mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to marketplace
      </Link>

      {/* Agent Header */}
      <div className="bg-brand-card border border-brand-border rounded-2xl p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getCategoryColor(agent.category || 'general')}`}>
                {agent.category || 'General'}
              </span>
              {agent.builtIn && (
                <span className="flex items-center gap-1 text-brand-green text-sm">
                  <Shield className="w-4 h-4" />
                  Built-in
                </span>
              )}
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">{agent.name}</h1>
            <p className="text-brand-muted">{agent.description}</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-brand-green">
              {formatUsdc(agent.priceUsdc)}
            </div>
            <div className="text-brand-muted text-sm flex items-center justify-end gap-1 mt-1">
              <TrendingUp className="w-4 h-4" />
              {agent.totalCalls.toLocaleString()} calls
            </div>
          </div>
        </div>
      </div>

      {/* Execution Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input */}
        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Input</h2>
          
          {/* Schema hint */}
          {agent.inputSchema && (
            <div className="mb-4 p-3 bg-brand-navy rounded-lg">
              <p className="text-xs text-brand-muted mb-2">Expected format:</p>
              <pre className="text-xs text-brand-cyan overflow-x-auto">
                {JSON.stringify(agent.inputSchema, null, 2)}
              </pre>
            </div>
          )}

          <textarea
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder='{"text": "Your input here..."}'
            className="
              w-full h-48 p-4 rounded-xl
              bg-brand-navy border border-brand-border
              text-white font-mono text-sm
              focus:outline-none focus:border-brand-cyan
              resize-none
            "
          />

          <button
            onClick={() => void handleExecute()}
            disabled={executing}
            className="
              w-full mt-4 py-3 rounded-xl font-semibold
              bg-brand-cyan text-brand-dark
              hover:bg-brand-cyan/90
              disabled:opacity-50 disabled:cursor-not-allowed
              flex items-center justify-center gap-2
              transition-colors
            "
          >
            {executing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Executing...
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                Execute Agent
              </>
            )}
          </button>
        </div>

        {/* Output */}
        <div className="bg-brand-card border border-brand-border rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Output</h2>
          
          {result ? (
            <div className="space-y-4">
              <div className="p-4 bg-brand-navy rounded-xl">
                <pre className="text-sm text-white overflow-x-auto">
                  {JSON.stringify(result.result, null, 2)}
                </pre>
              </div>
              
              <div className="flex items-center justify-between text-sm text-brand-muted">
                <span>Processing time: {result.processingMs}ms</span>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${result.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-cyan hover:underline"
                >
                  View transaction
                </a>
              </div>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-brand-muted">
              Execute the agent to see results
            </div>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      {payment && (
        <PaymentModal
          payment={payment}
          onClose={() => setPayment(null)}
          onSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}
