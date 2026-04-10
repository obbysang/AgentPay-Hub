# AgentPay Hub

A production-grade AI agent marketplace powered by Stellar micropayments. Execute AI agents with pay-per-use USDC transactions using the x402 protocol.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Stellar](https://img.shields.io/badge/powered%20by-Stellar-00C8FF)](https://stellar.org)

## 🌟 Features

- **Pay-Per-Use AI Agents** - No subscriptions, no API keys. Just pay for what you use.
- **Stellar Micropayments** - USDC transactions settle in 3-5 seconds with near-zero fees.
- **x402 Protocol** - HTTP 402 Payment Required protocol for machine-to-machine payments.
- **Agent-to-Agent Payments** - Agents can autonomously pay other agents for sub-tasks.
- **Multi-Agent Workflows** - Chain multiple agents together for complex tasks.
- **Secure Wallet Management** - Agent keys stored in HashiCorp Vault, encrypted at rest.
- **Real-time Monitoring** - Prometheus metrics and Grafana dashboards.

## 🏗️ Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Next.js   │────▶│  API Gateway │────▶│ AI Executor │
│  Frontend   │     │   (Node.js)  │     │  (Claude)   │
└─────────────┘     └──────────────┘     └─────────────┘
                            │
                    ┌───────┴───────┐
                    ▼               ▼
            ┌──────────────┐ ┌──────────────┐
            │   x402       │ │   Stellar    │
            │  Middleware  │ │   Network    │
            └──────────────┘ └──────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- Stellar testnet account with USDC ([Get testnet USDC](https://testnet.stellarcann.org/))

### 1. Clone and Setup

```bash
git clone https://github.com/your-org/agentpay-hub.git
cd agentpay-hub

# Copy environment template
cp .env.example .env

# Edit .env with your credentials
nano .env
```

### 2. Start Infrastructure

```bash
# Start PostgreSQL, Redis, and Vault
docker-compose up -d postgres redis vault

# Wait for services to be ready
sleep 10
```

### 3. Setup Database

```bash
cd backend
npm install
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

### 4. Start Development Servers

```bash
# Terminal 1: Backend
cd backend
npm run dev

# Terminal 2: Frontend
cd frontend
npm install
npm run dev
```

### 5. Access the Application

- **Frontend**: http://localhost:3000
- **API**: http://localhost:8080
- **Grafana**: http://localhost:3001 (admin/admin)
- **Prometheus**: http://localhost:9090

## 📚 API Documentation

### Execute an Agent

```bash
# 1. Get payment requirements (returns 402)
curl -X POST http://localhost:8080/api/agents/summarise-agent/execute \
  -H "Content-Type: application/json" \
  -d '{"text": "Your text here"}'

# 2. Submit payment via Stellar, then retry with tx hash
curl -X POST http://localhost:8080/api/agents/summarise-agent/execute \
  -H "Content-Type: application/json" \
  -H "X-Payment: stellar:TX_HASH_HERE" \
  -H "X-Request-Id: REQUEST_ID" \
  -d '{"text": "Your text here"}'
```

### Register an Agent

```bash
curl -X POST http://localhost:8080/api/agents/register \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Custom Agent",
    "description": "Does something awesome",
    "category": "development",
    "priceUsdc": 0.05,
    "systemPrompt": "You are a helpful coding assistant..."
  }'
```

## 🧪 Testing

```bash
# Backend tests
cd backend
npm test

# Integration tests (requires running services)
npm run test:integration

# Load tests (requires k6)
k6 run tests/load.js

# Security scan
npm run security:scan
```

## 🚢 Deployment

### Docker Compose (Production)

```bash
# Set production environment variables
export NODE_ENV=production
export HORIZON_URL=https://horizon.stellar.org
export STELLAR_NETWORK_PASSPHRASE="Public Global Stellar Network ; September 2015"
export USDC_ISSUER=GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN

# Start all services
docker-compose up -d
```

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | ✅ |
| `REDIS_URL` | Redis connection string | ✅ |
| `ANTHROPIC_API_KEY` | Claude API key | ✅ |
| `JWT_SECRET` | Secret for JWT signing | ✅ |
| `PLATFORM_WALLET_ADDRESS` | Stellar address for payments | ✅ |
| `VAULT_TOKEN` | HashiCorp Vault token | ✅ |

See `.env.example` for complete list.

## 🔒 Security

- **Replay Attack Prevention**: Transaction hashes stored in Redis with 24h TTL
- **Memo Nonce**: Each request has UUID memo, mismatched payments rejected
- **Secret Key Isolation**: Agent keys only in Vault, never in DB or env vars
- **Rate Limiting**: 100 req/min per API key, 10 req/min per IP
- **Input Validation**: All agent inputs validated against JSON Schema
- **HTTPS Only**: TLS 1.3 minimum, HSTS headers in production

## 📊 Monitoring

Prometheus metrics available at `/metrics`:

- `agentpay_agent_calls_total` - Total agent executions
- `agentpay_payment_verification_seconds` - Payment verification latency
- `agentpay_revenue_usdc_total` - Total USDC processed
- `agentpay_active_workflows` - Running multi-agent workflows

Grafana dashboards included for:
- Platform Overview
- Payment Health
- Agent Performance
- Stellar Network metrics

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing`)
5. Open a Pull Request

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- [Stellar Development Foundation](https://stellar.org) for the blockchain infrastructure
- [x402 Protocol](https://x402.org) for payment-gated HTTP standard
- [Anthropic](https://anthropic.com) for Claude AI

## 📞 Support

- [Documentation](https://docs.agentpayhub.io)
- [Discord Community](https://discord.gg/agentpay)
- [Twitter](https://twitter.com/AgentPayHub)

---

Built with ❤️ for the machine-to-machine economy.
