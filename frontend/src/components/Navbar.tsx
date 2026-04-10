'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { Wallet, Grid, User, LogOut, Sparkles } from 'lucide-react';

export function Navbar(): JSX.Element {
  const { user, logout, isAuthenticated } = useAuth();

  return (
    <nav className="border-b border-brand-border bg-brand-navy/80 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-brand-cyan" />
            <span className="text-xl font-bold gradient-text">
              AgentPay Hub
            </span>
          </Link>

          {/* Navigation */}
          <div className="hidden md:flex items-center gap-6">
            <Link 
              href="/"
              className="text-brand-muted hover:text-white transition-colors flex items-center gap-2"
            >
              <Grid className="w-4 h-4" />
              Marketplace
            </Link>
            <Link 
              href="/dashboard"
              className="text-brand-muted hover:text-white transition-colors flex items-center gap-2"
            >
              <Wallet className="w-4 h-4" />
              Dashboard
            </Link>
          </div>

          {/* Auth */}
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <span className="text-sm text-brand-muted hidden sm:block">
                  {user?.email}
                </span>
                <button
                  onClick={() => void logout()}
                  className="p-2 text-brand-muted hover:text-white transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-cyan text-brand-dark font-medium hover:bg-brand-cyan/90 transition-colors"
              >
                <User className="w-4 h-4" />
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
