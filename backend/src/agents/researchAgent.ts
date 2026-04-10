import { generateJSON } from '../services/aiService.js';
import { AgentManifest } from '../types/index.js';

export const AGENT_MANIFEST: AgentManifest = {
  id: 'web-research-agent',
  name: 'Web Researcher',
  description: 'Conducts research on a topic and provides structured findings. Note: This agent uses general knowledge; for real-time web search, integrate with a search API.',
  priceUsdc: 0.05,
  category: 'research',
  inputSchema: {
    type: 'object',
    properties: {
      query: { 
        type: 'string', 
        description: 'The research query or topic' 
      },
      depth: { 
        type: 'string', 
        enum: ['brief', 'detailed'],
        description: 'Research depth level',
        default: 'brief'
      },
    },
    required: ['query'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      findings: { 
        type: 'array', 
        items: { type: 'string' },
        description: 'List of key findings'
      },
      summary: { 
        type: 'string', 
        description: 'Executive summary of research'
      },
      sources: { 
        type: 'array', 
        items: { type: 'string' },
        description: 'Suggested search terms or sources'
      },
    },
    required: ['findings', 'summary'],
  },
};

export async function execute(payload: { 
  query: string; 
  depth?: 'brief' | 'detailed';
}): Promise<{ 
  findings: string[]; 
  summary: string;
  sources?: string[];
}> {
  const depth = payload.depth || 'brief';
  const detailLevel = depth === 'detailed' ? 'comprehensive and detailed' : 'concise but informative';
  
  const prompt = `Conduct ${detailLevel} research on the following topic and provide structured findings:

Topic: "${payload.query}"

Provide your response in this JSON format:
{
  "findings": ["Key finding 1", "Key finding 2", "Key finding 3", ...],
  "summary": "A brief executive summary of the research",
  "sources": ["Suggested search term 1", "Suggested search term 2", ...]
}`;

  const systemPrompt = `You are a research assistant agent. Provide accurate, well-structured research findings based on your knowledge. Always respond with valid JSON.`;

  return generateJSON<{ findings: string[]; summary: string; sources?: string[] }>(
    prompt,
    'anthropic',
    systemPrompt
  );
}
