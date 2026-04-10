import { logger } from './logger.js';
import { AgentManifest } from '../types/index.js';

// Registry of built-in agents
const agentRegistry = new Map<string, AgentModule>();

interface AgentModule {
  manifest: AgentManifest;
  execute: (payload: Record<string, unknown>) => Promise<unknown>;
}

// Load built-in agents
export async function loadBuiltInAgents(): Promise<void> {
  try {
    // Dynamic import of all agents in the agents directory
    const agentModules = import.meta.glob('../agents/*.ts', { eager: true });
    
    for (const [path, module] of Object.entries(agentModules)) {
      const agentModule = module as { AGENT_MANIFEST: AgentManifest; execute: Function };
      
      if (agentModule.AGENT_MANIFEST && agentModule.execute) {
        agentRegistry.set(agentModule.AGENT_MANIFEST.id, {
          manifest: agentModule.AGENT_MANIFEST,
          execute: agentModule.execute,
        });
        logger.info('Loaded built-in agent', { 
          id: agentModule.AGENT_MANIFEST.id,
          name: agentModule.AGENT_MANIFEST.name 
        });
      }
    }
  } catch (error) {
    logger.error('Failed to load built-in agents', { error });
  }
}

export function loadAgent(agentId: string): AgentModule {
  const agent = agentRegistry.get(agentId);
  if (!agent) {
    throw new Error(`Agent not found: ${agentId}`);
  }
  return agent;
}

export function listAgents(): AgentManifest[] {
  return Array.from(agentRegistry.values()).map(m => m.manifest);
}

export function isBuiltInAgent(agentId: string): boolean {
  return agentRegistry.has(agentId);
}

export default {
  loadBuiltInAgents,
  loadAgent,
  listAgents,
  isBuiltInAgent,
};
