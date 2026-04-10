import { generateJSON } from '../services/aiService.js';
import { AgentManifest } from '../types/index.js';

export const AGENT_MANIFEST: AgentManifest = {
  id: 'code-review-agent',
  name: 'Code Reviewer',
  description: 'Reviews code for bugs, security issues, and best practices.',
  priceUsdc: 0.04,
  category: 'development',
  inputSchema: {
    type: 'object',
    properties: {
      code: { 
        type: 'string', 
        description: 'The code to review' 
      },
      language: { 
        type: 'string', 
        description: 'Programming language (e.g., "JavaScript", "Python", "Rust")',
      },
      focus: { 
        type: 'array',
        items: { type: 'string', enum: ['bugs', 'security', 'performance', 'style'] },
        description: 'Areas to focus on',
        default: ['bugs', 'security']
      },
    },
    required: ['code', 'language'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      issues: { 
        type: 'array',
        items: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['high', 'medium', 'low'] },
            line: { type: 'number' },
            description: { type: 'string' },
            suggestion: { type: 'string' },
          }
        },
        description: 'List of issues found'
      },
      summary: { 
        type: 'string', 
        description: 'Overall assessment'
      },
      score: { 
        type: 'number', 
        description: 'Code quality score (0-100)'
      },
    },
    required: ['issues', 'summary', 'score'],
  },
};

interface CodeReviewResult {
  issues: Array<{
    severity: 'high' | 'medium' | 'low';
    line?: number;
    description: string;
    suggestion: string;
  }>;
  summary: string;
  score: number;
}

export async function execute(payload: { 
  code: string; 
  language: string;
  focus?: string[];
}): Promise<CodeReviewResult> {
  const focusAreas = payload.focus?.join(', ') || 'bugs, security';
  
  const prompt = `Review the following ${payload.language} code focusing on: ${focusAreas}

\`\`\`${payload.language}
${payload.code}
\`\`\`

Provide your response in this JSON format:
{
  "issues": [
    {
      "severity": "high|medium|low",
      "line": 10,
      "description": "Description of the issue",
      "suggestion": "How to fix it"
    }
  ],
  "summary": "Overall code assessment",
  "score": 85
}`;

  const systemPrompt = `You are a senior software engineer performing code reviews. Be thorough but constructive. Always respond with valid JSON.`;

  return generateJSON<CodeReviewResult>(
    prompt,
    'anthropic',
    systemPrompt
  );
}
