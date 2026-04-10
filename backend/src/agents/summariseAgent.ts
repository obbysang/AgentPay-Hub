import { generateJSON } from '../services/aiService.js';
import { AgentManifest } from '../types/index.js';

export const AGENT_MANIFEST: AgentManifest = {
  id: 'summarise-agent',
  name: 'Text Summariser',
  description: 'Condenses any text into key bullet points and a brief summary.',
  priceUsdc: 0.02,
  category: 'text-processing',
  inputSchema: {
    type: 'object',
    properties: {
      text: { 
        type: 'string', 
        description: 'The text to summarise' 
      },
      maxBullets: { 
        type: 'number', 
        description: 'Maximum number of bullet points (default: 5)',
        default: 5 
      },
    },
    required: ['text'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      summary: { 
        type: 'string', 
        description: 'A concise summary of the text' 
      },
      bullets: { 
        type: 'array', 
        items: { type: 'string' },
        description: 'Key bullet points from the text'
      },
    },
    required: ['summary', 'bullets'],
  },
};

export async function execute(payload: { 
  text: string; 
  maxBullets?: number;
}): Promise<{ summary: string; bullets: string[] }> {
  const maxBullets = payload.maxBullets || 5;
  
  const prompt = `Please summarise the following text into a concise summary and up to ${maxBullets} key bullet points.

Text to summarise:
"""
${payload.text}
"""

Provide your response in this JSON format:
{
  "summary": "A 2-3 sentence summary of the main points",
  "bullets": ["Key point 1", "Key point 2", ...]
}`;

  const systemPrompt = `You are a precise text summarisation agent. Your task is to condense text while preserving key information. Always respond with valid JSON.`;

  return generateJSON<{ summary: string; bullets: string[] }>(
    prompt,
    'anthropic',
    systemPrompt
  );
}
