#!/bin/bash

# AgentPay Hub Setup Script
# This script helps you get started with AgentPay Hub development

set -e

echo "🚀 Setting up AgentPay Hub..."

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 20+"
    exit 1
fi

if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker"
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
    echo "❌ Node.js version 20+ required. Current: $(node -v)"
    exit 1
fi

echo "✅ Prerequisites OK"

# Setup environment file
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    
    # Generate random secrets
    JWT_SECRET=$(openssl rand -base64 32)
    POSTGRES_PASSWORD=$(openssl rand -base64 16)
    REDIS_PASSWORD=$(openssl rand -base64 16)
    VAULT_TOKEN=$(openssl rand -base64 16)
    
    # Update .env file
    sed -i.bak "s/your_super_secret_jwt_key_min_32_chars_long/$JWT_SECRET/g" .env
    sed -i.bak "s/your_secure_password/$POSTGRES_PASSWORD/g" .env
    sed -i.bak "s/your_redis_password/$REDIS_PASSWORD/g" .env
    sed -i.bak "s/your_vault_root_token/$VAULT_TOKEN/g" .env
    
    rm -f .env.bak
    
    echo "⚠️  Please edit .env and add your API keys:"
    echo "   - ANTHROPIC_API_KEY"
    echo "   - PLATFORM_WALLET_ADDRESS"
    echo ""
    read -p "Press enter to continue after editing .env..."
else
    echo "✅ .env file already exists"
fi

# Start infrastructure
echo "🐳 Starting Docker infrastructure..."
docker-compose up -d postgres redis vault

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 10

# Setup backend
echo "📦 Setting up backend..."
cd backend

if [ ! -d node_modules ]; then
    echo "Installing backend dependencies..."
    npm install
fi

echo "Generating Prisma client..."
npx prisma generate

echo "Running database migrations..."
npx prisma migrate dev --name init

echo "Seeding database..."
npx prisma db seed || true

cd ..

# Setup frontend
echo "🎨 Setting up frontend..."
cd frontend

if [ ! -d node_modules ]; then
    echo "Installing frontend dependencies..."
    npm install
fi

cd ..

echo ""
echo "✅ Setup complete!"
echo ""
echo "🚀 To start development:"
echo ""
echo "  Terminal 1 (Backend):"
echo "    cd backend && npm run dev"
echo ""
echo "  Terminal 2 (Frontend):"
echo "    cd frontend && npm run dev"
echo ""
echo "📱 Access your application:"
echo "    Frontend: http://localhost:3000"
echo "    API:      http://localhost:8080"
echo ""
echo "📚 Documentation: https://docs.agentpayhub.io"
