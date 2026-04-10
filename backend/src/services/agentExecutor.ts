import { db } from '../lib/db.js';
import { logger } from '../lib/logger.js';
import { agentCallsTotal, agentExecutionDuration, revenueUsdcTotal } from '../lib/metrics.js';
import { generateJSON } from './aiService.js';
import { Agent, AgentExecutionResponse, ExecutionContext } from '../types/index.js';

export async function executeAgent(
  context: ExecutionContext
): Promise<AgentExecutionResponse> {
  const startTime = Date.now();
  
  try {
    // Get agent details
    const agent = await db.agent.findUnique({
      where: { id: context.agentId },
    });

    if (!agent) {
      throw new Error('Agent not found');
    }

    if (!agent.active) {
      throw new Error('Agent is inactive');
    }

    // Validate input against schema
    if (agent.inputSchema) {
      const validation = validateInput(context.payload, agent.inputSchema);
      if (!validation.valid) {
        throw new Error(`Input validation failed: ${validation.error}`);
      }
    }

    // Execute agent logic
    const result = await runAgentLogic(agent, context.payload);

    // Record transaction
    await db.transaction.create({
      data: {
        agentId: context.agentId,
        callerId: context.callerId,
        txHash: context.txHash,
        amountUsdc: agent.priceUsdc,
        status: 'confirmed',
        requestId: crypto.randomUUID(),
      },
    });

    // Update agent stats
    await db.agent.update({
      where: { id: context.agentId },
      data: {
        totalCalls: { increment: 1 },
      },
    });

    // Record metrics
    const duration = (Date.now() - startTime) / 1000;
    agentCallsTotal.inc({ agent_id: context.agentId, status: 'success' });
    agentExecutionDuration.observe({ agent_id: context.agentId }, duration);
    revenueUsdcTotal.inc({ agent_id: context.agentId }, parseFloat(agent.priceUsdc.toString()));

    logger.info('Agent executed successfully', {
      agentId: context.agentId,
      txHash: context.txHash,
      duration,
    });

    return {
      result,
      txHash: context.txHash,
      agentId: context.agentId,
      processingMs: Date.now() - startTime,
    };

  } catch (error) {
    agentCallsTotal.inc({ agent_id: context.agentId, status: 'error' });
    logger.error('Agent execution failed', {
      agentId: context.agentId,
      error,
    });
    throw error;
  }
}

async function runAgentLogic(
  agent: Agent,
  payload: Record<string, unknown>
): Promise<unknown> {
  const systemPrompt = agent.systemPrompt || getDefaultSystemPrompt(agent);
  const userPrompt = formatPayloadForAgent(payload);

  // Use the configured model provider
  const provider = agent.modelProvider as 'anthropic' | 'openai';

  const result = await generateJSON<Record<string, unknown>>(
    userPrompt,
    provider,
    systemPrompt
  );

  // Validate output against schema if defined
  if (agent.outputSchema) {
    const validation = validateOutput(result, agent.outputSchema);
    if (!validation.valid) {
      throw new Error(`Output validation failed: ${validation.error}`);
    }
  }

  return result;
}

function getDefaultSystemPrompt(agent: Agent): string {
  return `You are ${agent.name}. ${agent.description || ''}
  
Respond with valid JSON that matches the expected output schema.
Be concise and accurate in your responses.`;
}

function formatPayloadForAgent(payload: Record<string, unknown>): string {
  return JSON.stringify(payload, null, 2);
}

interface ValidationResult {
  valid: boolean;
  error?: string;
}

function validateInput(
  payload: Record<string, unknown>,
  schema: unknown
): ValidationResult {
  try {
    const jsonSchema = schema as { required?: string[]; properties?: Record<string, unknown> };
    
    // Check required fields
    if (jsonSchema.required) {
      for (const field of jsonSchema.required) {
        if (!(field in payload)) {
          return { valid: false, error: `Missing required field: ${field}` };
        }
      }
    }

    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid schema' };
  }
}

function validateOutput(
  result: Record<string, unknown>,
  schema: unknown
): ValidationResult {
  try {
    const jsonSchema = schema as { properties?: Record<string, unknown> };
    
    // Basic check for expected properties
    if (jsonSchema.properties) {
      for (const key of Object.keys(jsonSchema.properties)) {
        if (!(key in result)) {
          return { valid: false, error: `Missing output field: ${key}` };
        }
      }
    }

    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid output schema' };
  }
}

export default {
  executeAgent,
};
