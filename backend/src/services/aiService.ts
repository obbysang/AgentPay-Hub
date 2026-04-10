import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { config } from '../lib/config.js';
import { logger } from '../lib/logger.js';
import { AIMessage, AIResponse } from '../types/index.js';

const anthropic = new Anthropic({
  apiKey: config.anthropicApiKey,
});

const openai = config.openaiApiKey 
  ? new OpenAI({ apiKey: config.openaiApiKey })
  : null;

export async function callClaude(
  messages: AIMessage[],
  systemPrompt?: string,
  maxTokens = 1024
): Promise<AIResponse> {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: messages.map(m => ({
        role: m.role === 'system' ? 'assistant' : m.role,
        content: m.content,
      })),
    });

    const content = response.content[0];
    const textContent = content.type === 'text' ? content.text : '';

    return {
      content: textContent,
      usage: {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      },
      model: response.model,
    };
  } catch (error) {
    logger.error('Claude API error', { error });
    throw new Error(`Claude API error: ${(error as Error).message}`);
  }
}

export async function callOpenAI(
  messages: AIMessage[],
  model = 'gpt-4o',
  maxTokens = 1024
): Promise<AIResponse> {
  if (!openai) {
    throw new Error('OpenAI API key not configured');
  }

  try {
    const response = await openai.chat.completions.create({
      model,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content,
      })),
      max_tokens: maxTokens,
    });

    const choice = response.choices[0];
    return {
      content: choice.message.content || '',
      usage: {
        promptTokens: response.usage?.prompt_tokens || 0,
        completionTokens: response.usage?.completion_tokens || 0,
        totalTokens: response.usage?.total_tokens || 0,
      },
      model: response.model,
    };
  } catch (error) {
    logger.error('OpenAI API error', { error });
    throw new Error(`OpenAI API error: ${(error as Error).message}`);
  }
}

export async function generateText(
  prompt: string,
  provider: 'anthropic' | 'openai' = 'anthropic',
  systemPrompt?: string
): Promise<string> {
  const messages: AIMessage[] = [{ role: 'user', content: prompt }];
  
  if (provider === 'anthropic') {
    const response = await callClaude(messages, systemPrompt);
    return response.content;
  } else {
    const response = await callOpenAI(messages);
    return response.content;
  }
}

export async function generateJSON<T>(
  prompt: string,
  provider: 'anthropic' | 'openai' = 'anthropic',
  systemPrompt = 'You are a helpful assistant. Always respond with valid JSON only.'
): Promise<T> {
  const jsonPrompt = `${prompt}\n\nRespond with valid JSON only.`;
  const content = await generateText(jsonPrompt, provider, systemPrompt);
  
  try {
    // Try to extract JSON from the response (in case there's extra text)
    const jsonMatch = content.match(/\{[\s\S]*\}/) || content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as T;
    }
    return JSON.parse(content) as T;
  } catch (error) {
    logger.error('Failed to parse JSON response', { content, error });
    throw new Error('Invalid JSON response from AI');
  }
}

export default {
  callClaude,
  callOpenAI,
  generateText,
  generateJSON,
};
