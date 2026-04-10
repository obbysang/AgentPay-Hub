'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Agent } from '@/types';
import { formatUsdc, getCategoryColor } from '@/lib/utils';
import { Play, TrendingUp, Shield } from 'lucide-react';

interface AgentCardProps {
  agent: Agent;
}

export function AgentCard({ agent }: AgentCardProps): JSX.Element {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Link href={`/agent/${agent.slug}`}>
      <div
        className={`
          relative bg-brand-card border border-brand-border rounded-xl p-5
          transition-all duration-300 cursor-pointer
          ${isHovered ? 'border-brand-cyan shadow-[0_0_20px_rgba(0,200,255,0.15)]' : ''}
        `}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Category Badge */}
        <span className={`
          inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
          ${getCategoryColor(agent.category || 'general')}
        `}>
          {agent.category || 'General'}
        </span>

        {/* Built-in badge */}
        {agent.builtIn && (
          <span className="absolute top-5 right-5 text-brand-green">
            <Shield className="w-4 h-4" />
          </span>
        )}

        {/* Name */}
        <h3 className="text-white font-bold text-lg mt-3">{agent.name}</h3>

        {/* Description */}
        <p className="text-brand-muted text-sm mt-2 line-clamp-2">
          {agent.description}
        </p>

        {/* Stats */}
        <div className="flex items-center gap-4 mt-4 text-sm">
          <span className="text-brand-green font-bold">
            {formatUsdc(agent.priceUsdc)}
          </span>
          <span className="text-brand-muted flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            {agent.totalCalls.toLocaleString()} calls
          </span>
          {agent.successRate && (
            <span className="text-brand-cyan">
              {agent.successRate}% success
            </span>
          )}
        </div>

        {/* Execute Button */}
        <button
          className={`
            w-full mt-4 py-2.5 rounded-lg font-semibold text-sm
            flex items-center justify-center gap-2
            transition-all duration-200
            ${isHovered 
              ? 'bg-brand-cyan text-brand-dark' 
              : 'bg-brand-border text-white hover:bg-brand-cyan hover:text-brand-dark'
            }
          `}
        >
          <Play className="w-4 h-4" />
          Execute Agent
        </button>
      </div>
    </Link>
  );
}
