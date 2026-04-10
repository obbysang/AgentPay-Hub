'use client';

import { useState, FormEvent } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { Loader2, Mail, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LoginPage(): JSX.Element | null {
  const [email, setEmail] = useState('');
  const { login, isAuthenticated } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Redirect if already authenticated
  if (isAuthenticated) {
    router.push('/dashboard');
    return null;
  }

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    
    if (!email || !email.includes('@')) {
      toast.error('Please enter a valid email');
      return;
    }

    setLoading(true);
    try {
      await login(email);
      toast.success('Welcome to AgentPay Hub!');
      router.push('/dashboard');
    } catch (error) {
      toast.error('Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Sparkles className="w-12 h-12 text-brand-cyan mx-auto mb-4" />
          <h1 className="text-3xl font-bold gradient-text mb-2">
            Welcome Back
          </h1>
          <p className="text-brand-muted">
            Sign in to access your wallet and agents
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-brand-text mb-2">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-muted" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="
                  w-full pl-10 pr-4 py-3 rounded-xl
                  bg-brand-card border border-brand-border
                  text-white placeholder:text-brand-muted
                  focus:outline-none focus:border-brand-cyan
                  transition-colors
                "
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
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
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Demo Note */}
        <div className="mt-8 p-4 bg-brand-card border border-brand-border rounded-xl">
          <p className="text-sm text-brand-muted text-center">
            <strong className="text-white">Demo Mode:</strong> Enter any email to create an account or sign in.
            No password required for this demo.
          </p>
        </div>
      </div>
    </div>
  );
}
