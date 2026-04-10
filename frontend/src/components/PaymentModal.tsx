'use client';

import { useState } from 'react';
import { PaymentRequest } from '@/types';
import { payWithFreighter, getExplorerUrl } from '@/lib/stellar';
import { formatUsdc, truncateAddress } from '@/lib/utils';
import { X, Wallet, ExternalLink, Loader2, CheckCircle } from 'lucide-react';

interface PaymentModalProps {
  payment: PaymentRequest;
  onClose: () => void;
  onSuccess: (txHash: string) => void;
}

export function PaymentModal({ payment, onClose, onSuccess }: PaymentModalProps): JSX.Element {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const handlePay = async (): Promise<void> => {
    setLoading(true);
    setError(null);

    try {
      const hash = await payWithFreighter(payment);
      if (hash) {
        setTxHash(hash);
        onSuccess(hash);
      }
    } catch (err) {
      setError((err as Error).message || 'Payment failed');
    } finally {
      setLoading(false);
    }
  };

  const isExpired = Date.now() > payment.expiry;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-brand-navy border border-brand-border rounded-2xl max-w-md w-full p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Payment Required</h2>
          <button
            onClick={onClose}
            className="text-brand-muted hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {txHash ? (
          /* Success State */
          <div className="text-center py-6">
            <CheckCircle className="w-16 h-16 text-brand-green mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">
              Payment Submitted!
            </h3>
            <p className="text-brand-muted mb-4">
              Your transaction is being processed on the Stellar network.
            </p>
            <a
              href={getExplorerUrl(txHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-brand-cyan hover:underline"
            >
              View on Explorer
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ) : (
          <>
            {/* Payment Details */}
            <div className="bg-brand-card rounded-xl p-4 mb-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-brand-muted">Amount</span>
                <span className="text-2xl font-bold text-brand-green">
                  {formatUsdc(parseFloat(payment.amount))}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-brand-muted">Network</span>
                <span className="text-white capitalize">{payment.network}</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span className="text-brand-muted">Asset</span>
                <span className="text-white">{payment.asset}</span>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span className="text-brand-muted">To</span>
                <span className="text-white font-mono">
                  {truncateAddress(payment.destination)}
                </span>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-3 mb-4">
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {/* Expired Warning */}
            {isExpired && (
              <div className="bg-yellow-500/10 border border-yellow-500/50 rounded-lg p-3 mb-4">
                <p className="text-yellow-400 text-sm">
                  This payment request has expired. Please try again.
                </p>
              </div>
            )}

            {/* Pay Button */}
            <button
              onClick={handlePay}
              disabled={loading || isExpired}
              className="
                w-full py-3 rounded-xl font-semibold
                bg-brand-cyan text-brand-dark
                hover:bg-brand-cyan/90
                disabled:opacity-50 disabled:cursor-not-allowed
                flex items-center justify-center gap-2
                transition-colors
              "
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Wallet className="w-5 h-5" />
                  Pay with Freighter
                </>
              )}
            </button>

            <p className="text-center text-brand-muted text-sm mt-4">
              Make sure you have Freighter wallet installed and funded with USDC
            </p>
          </>
        )}
      </div>
    </div>
  );
}
