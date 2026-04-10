'use client';

import { useState } from 'react';
import { useAgents } from '@/hooks/useAgents';
import { AgentCard } from '@/components/AgentCard';
import { Search, Filter, Loader2 } from 'lucide-react';

const categories = ['All', 'Text Processing', 'Research', 'Development'];

export default function Home(): JSX.Element {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  
  const { data: agents, isLoading } = useAgents({
    search: search || undefined,
    category: category !== 'All' ? category.toLowerCase().replace(' ', '-') : undefined,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Hero */}
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          <span className="gradient-text">AI Agent Marketplace</span>
        </h1>
        <p className="text-brand-muted text-lg max-w-2xl mx-auto">
          Pay-per-use AI agents powered by Stellar micropayments. 
          No subscriptions, no API keys—just execute and pay.
        </p>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-muted" />
          <input
            type="text"
            placeholder="Search agents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="
              w-full pl-10 pr-4 py-3 rounded-xl
              bg-brand-card border border-brand-border
              text-white placeholder:text-brand-muted
              focus:outline-none focus:border-brand-cyan
              transition-colors
            "
          />
        </div>
        
        <div className="flex items-center gap-2 overflow-x-auto">
          <Filter className="w-5 h-5 text-brand-muted" />
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`
                px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap
                transition-colors
                ${category === cat
                  ? 'bg-brand-cyan text-brand-dark'
                  : 'bg-brand-card text-brand-muted hover:text-white border border-brand-border'
                }
              `}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Agents Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-brand-cyan" />
        </div>
      ) : agents?.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-brand-muted">No agents found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agents?.map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>
      )}

      {/* Stats */}
      <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-brand-card border border-brand-border rounded-xl p-6 text-center">
          <div className="text-3xl font-bold text-brand-cyan mb-1">
            {agents?.length || 0}+
          </div>
          <div className="text-brand-muted">Active Agents</div>
        </div>
        <div className="bg-brand-card border border-brand-border rounded-xl p-6 text-center">
          <div className="text-3xl font-bold text-brand-green mb-1">
            &lt; 3s
          </div>
          <div className="text-brand-muted">Avg. Response Time</div>
        </div>
        <div className="bg-brand-card border border-brand-border rounded-xl p-6 text-center">
          <div className="text-3xl font-bold text-brand-purple mb-1">
            $0.02
          </div>
          <div className="text-brand-muted">Starting Price</div>
        </div>
      </div>
    </div>
  );
}
