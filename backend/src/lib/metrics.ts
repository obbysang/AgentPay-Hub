import { register, Counter, Histogram, Gauge } from 'prom-client';

// Agent execution metrics
export const agentCallsTotal = new Counter({
  name: 'agentpay_agent_calls_total',
  help: 'Total agent executions',
  labelNames: ['agent_id', 'status'],
});

export const agentExecutionDuration = new Histogram({
  name: 'agentpay_agent_execution_seconds',
  help: 'Agent execution time in seconds',
  labelNames: ['agent_id'],
  buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
});

// Payment metrics
export const paymentVerificationDuration = new Histogram({
  name: 'agentpay_payment_verification_seconds',
  help: 'Time to verify Stellar payment',
  buckets: [0.1, 0.5, 1, 2, 5],
});

export const paymentAttemptsTotal = new Counter({
  name: 'agentpay_payment_attempts_total',
  help: 'Total payment attempts',
  labelNames: ['status'],
});

export const revenueUsdcTotal = new Counter({
  name: 'agentpay_revenue_usdc_total',
  help: 'Total USDC processed',
  labelNames: ['agent_id'],
});

// Workflow metrics
export const activeWorkflows = new Gauge({
  name: 'agentpay_active_workflows',
  help: 'Currently running multi-agent workflows',
});

export const workflowDuration = new Histogram({
  name: 'agentpay_workflow_duration_seconds',
  help: 'Workflow execution time',
  buckets: [1, 5, 10, 30, 60, 120, 300],
});

// API metrics
export const apiRequestsTotal = new Counter({
  name: 'agentpay_api_requests_total',
  help: 'Total API requests',
  labelNames: ['method', 'route', 'status_code'],
});

export const apiRequestDuration = new Histogram({
  name: 'agentpay_api_request_duration_seconds',
  help: 'API request duration',
  labelNames: ['method', 'route'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
});

// Database metrics
export const dbQueryDuration = new Histogram({
  name: 'agentpay_db_query_duration_seconds',
  help: 'Database query duration',
  labelNames: ['operation', 'table'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5],
});

// System metrics
export const connectedClients = new Gauge({
  name: 'agentpay_connected_clients',
  help: 'Number of connected clients',
});

// Register all metrics
register.registerMetric(agentCallsTotal);
register.registerMetric(agentExecutionDuration);
register.registerMetric(paymentVerificationDuration);
register.registerMetric(paymentAttemptsTotal);
register.registerMetric(revenueUsdcTotal);
register.registerMetric(activeWorkflows);
register.registerMetric(workflowDuration);
register.registerMetric(apiRequestsTotal);
register.registerMetric(apiRequestDuration);
register.registerMetric(dbQueryDuration);
register.registerMetric(connectedClients);

// Export metrics endpoint handler
export async function getMetrics(): Promise<string> {
  return register.metrics();
}

export { register };
export default register;
