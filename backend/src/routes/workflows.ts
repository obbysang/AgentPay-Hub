import { Router } from 'express';
import { authenticateApiKey } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { db } from '../lib/db.js';
import { activeWorkflows, workflowDuration } from '../lib/metrics.js';
import { logger } from '../lib/logger.js';
import { WorkflowDefinition, WorkflowStep } from '../types/index.js';

const router = Router();

// Create workflow
router.post('/', authenticateApiKey, asyncHandler(async (req, res) => {
  const { name, definition } = req.body;

  if (!name || !definition) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  // Validate workflow definition
  const validation = validateWorkflowDefinition(definition);
  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const workflow = await db.workflow.create({
    data: {
      name,
      ownerId: req.user!.userId,
      definition,
    },
  });

  res.status(201).json({ workflow });
}));

// List workflows
router.get('/', authenticateApiKey, asyncHandler(async (req, res) => {
  const workflows = await db.workflow.findMany({
    where: { ownerId: req.user!.userId },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ workflows });
}));

// Get workflow
router.get('/:id', authenticateApiKey, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const workflow = await db.workflow.findUnique({
    where: { id },
  });

  if (!workflow) {
    res.status(404).json({ error: 'Workflow not found' });
    return;
  }

  if (workflow.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  res.json({ workflow });
}));

// Execute workflow
router.post('/:id/run', authenticateApiKey, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { inputs } = req.body;

  const workflow = await db.workflow.findUnique({
    where: { id },
  });

  if (!workflow) {
    res.status(404).json({ error: 'Workflow not found' });
    return;
  }

  if (workflow.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  // Create workflow run
  const run = await db.workflowRun.create({
    data: {
      workflowId: id,
      status: 'running',
    },
  });

  // Start execution asynchronously
  executeWorkflowRun(run.id, workflow.definition as WorkflowDefinition, inputs || {})
    .catch(error => {
      logger.error('Workflow execution failed', { runId: run.id, error });
    });

  res.json({
    runId: run.id,
    status: 'running',
  });
}));

// Get workflow run status
router.get('/run/:runId', authenticateApiKey, asyncHandler(async (req, res) => {
  const { runId } = req.params;

  const run = await db.workflowRun.findUnique({
    where: { id: runId },
    include: { workflow: true },
  });

  if (!run) {
    res.status(404).json({ error: 'Workflow run not found' });
    return;
  }

  if (run.workflow.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  res.json({
    run: {
      ...run,
      totalSpent: run.totalSpent ? parseFloat(run.totalSpent.toString()) : null,
    },
  });
}));

// Delete workflow
router.delete('/:id', authenticateApiKey, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const workflow = await db.workflow.findUnique({
    where: { id },
  });

  if (!workflow) {
    res.status(404).json({ error: 'Workflow not found' });
    return;
  }

  if (workflow.ownerId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  await db.workflow.delete({ where: { id } });

  res.json({ message: 'Workflow deleted' });
}));

// Execute workflow run
async function executeWorkflowRun(
  runId: string,
  definition: WorkflowDefinition,
  inputs: Record<string, unknown>
): Promise<void> {
  const startTime = Date.now();
  activeWorkflows.inc();

  const results: Record<string, unknown> = {};
  let totalSpent = 0;

  try {
    // Build dependency graph
    const steps = definition.steps;
    const completedSteps = new Set<string>();

    while (completedSteps.size < steps.length) {
      // Find steps that can be executed
      const executableSteps = steps.filter(step => {
        if (completedSteps.has(step.id)) return false;
        if (!step.dependsOn) return true;
        return step.dependsOn.every(dep => completedSteps.has(dep));
      });

      if (executableSteps.length === 0) {
        throw new Error('Circular dependency detected in workflow');
      }

      // Execute steps in parallel
      const stepPromises = executableSteps.map(async step => {
        const stepInput = resolveStepInput(step, inputs, results);
        
        // Call the agent
        const targetUrl = `${process.env.API_URL || 'http://localhost:8080'}/api/agents/${step.agent}/execute`;
        
        // Note: In a real implementation, you'd need to handle payment
        // For now, we simulate the call
        const response = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(stepInput),
        });

        if (!response.ok) {
          throw new Error(`Step ${step.id} failed: ${response.statusText}`);
        }

        const data = await response.json();
        results[step.id] = data.result;
        completedSteps.add(step.id);
      });

      await Promise.all(stepPromises);
    }

    // Mark as completed
    await db.workflowRun.update({
      where: { id: runId },
      data: {
        status: 'completed',
        result: results,
        totalSpent,
        completedAt: new Date(),
      },
    });

    const duration = (Date.now() - startTime) / 1000;
    workflowDuration.observe(duration);

  } catch (error) {
    await db.workflowRun.update({
      where: { id: runId },
      data: {
        status: 'failed',
        result: { error: (error as Error).message },
        completedAt: new Date(),
      },
    });
  } finally {
    activeWorkflows.dec();
  }
}

function resolveStepInput(
  step: WorkflowStep,
  inputs: Record<string, unknown>,
  results: Record<string, unknown>
): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(step.input)) {
    if (typeof value === 'string') {
      // Replace template variables
      if (value.startsWith('{{') && value.endsWith('}}')) {
        const varPath = value.slice(2, -2);
        
        if (varPath.startsWith('user')) {
          // User input
          const inputKey = varPath.replace('user', '').toLowerCase();
          resolved[key] = inputs[inputKey];
        } else if (varPath.includes('.')) {
          // Reference to previous step output
          const [stepId, outputKey] = varPath.split('.');
          const stepResult = results[stepId] as Record<string, unknown>;
          resolved[key] = stepResult?.[outputKey];
        } else {
          resolved[key] = value;
        }
      } else {
        resolved[key] = value;
      }
    } else {
      resolved[key] = value;
    }
  }

  return resolved;
}

function validateWorkflowDefinition(def: WorkflowDefinition): { valid: boolean; error?: string } {
  if (!def.steps || !Array.isArray(def.steps) || def.steps.length === 0) {
    return { valid: false, error: 'Workflow must have at least one step' };
  }

  const stepIds = new Set<string>();
  
  for (const step of def.steps) {
    if (!step.id || !step.agent) {
      return { valid: false, error: 'Each step must have an id and agent' };
    }
    
    if (stepIds.has(step.id)) {
      return { valid: false, error: `Duplicate step id: ${step.id}` };
    }
    
    stepIds.add(step.id);

    // Validate dependencies exist
    if (step.dependsOn) {
      for (const dep of step.dependsOn) {
        if (!stepIds.has(dep) && !def.steps.find(s => s.id === dep)) {
          return { valid: false, error: `Dependency not found: ${dep}` };
        }
      }
    }
  }

  return { valid: true };
}

export default router;
