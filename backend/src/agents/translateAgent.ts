import { generateJSON } from '../services/aiService.js';
import { AgentManifest } from '../types/index.js';

export const AGENT_MANIFEST: AgentManifest = {
  id: 'translate-agent',
  name: 'Text Translator',
  description: 'Translates text between multiple languages with natural fluency.',
  priceUsdc: 0.03,
  category: 'text-processing',
  inputSchema: {
    type: 'object',
    properties: {
      text: { 
        type: 'string', 
        description: 'The text to translate' 
      },
      targetLang: { 
        type: 'string', 
        description: 'Target language (e.g., "Spanish", "French", "German")',
      },
      sourceLang: { 
        type: 'string', 
        description: 'Source language (optional, auto-detect if not provided)',
      },
    },
    required: ['text', 'targetLang'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      translation: { 
        type: 'string', 
        description: 'The translated text' 
      },
      detectedSourceLang: { 
        type: 'string', 
        description: 'Detected source language (if auto-detected)'
      },
    },
    required: ['translation'],
  },
};

export async function execute(payload: { 
  text: string; 
  targetLang: string;
  sourceLang?: string;
}): Promise<{ translation: string; detectedSourceLang?: string }> {
  const sourceHint = payload.sourceLang 
    ? `from ${payload.sourceLang}` 
    : '(auto-detect source language)';
  
  const prompt = `Translate the following text ${sourceHint} to ${payload.targetLang}:

"""
${payload.text}
"""

Provide your response in this JSON format:
{
  "translation": "The translated text",
  "detectedSourceLang": "Detected source language name (optional)"
}`;

  const systemPrompt = `You are a professional translation agent. Provide accurate, natural-sounding translations. Always respond with valid JSON.`;

  return generateJSON<{ translation: string; detectedSourceLang?: string }>(
    prompt,
    'anthropic',
    systemPrompt
  );
}
