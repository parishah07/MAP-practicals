#!/bin/bash

# Circuit Breaker Demo - Setup Script
# This script helps set up and test the circuit breaker demonstration

set -e

echo "🔧 Circuit Breaker Microservices Demo Setup"
echo "=========================================="

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command_exists docker; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

if ! command_exists docker-compose; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Setup environment
echo "🌍 Setting up environment..."
if [ ! -f .env ]; then
    cp .env.example .env
    echo "✅ Environment file created from template"
else
    echo "✅ Environment file already exists"
fi

# Build and start services
echo "🐳 Building and starting services..."
docker-compose down -v 2>/dev/null || true
docker-compose up --build -d

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 10

# Health check
echo "🏥 Performing health checks..."

check_service() {
    local service_name=$1
    local url=$2
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s -f "$url" > /dev/null; then
            echo "✅ $service_name is healthy"
            return 0
        fi
        echo "⏳ Waiting for $service_name... (attempt $attempt/$max_attempts)"
        sleep 2
        attempt=$((attempt + 1))
    done
    
    echo "❌ $service_name failed to start"
    return 1
}

if check_service "Frontend" "http://localhost:3000/health" && \
   check_service "Backend" "http://localhost:3001/health"; then
    echo ""
    echo "🎉 Setup completed successfully!"
    echo ""
    echo "🌐 Access the application:"
    echo "   Frontend Dashboard: http://localhost:3000"
    echo "   Backend API: http://localhost:3001"
    echo "   Prometheus: http://localhost:9090"
    echo ""
    echo "📚 Next steps:"
    echo "   1. Open http://localhost:3000 in your browser"
    echo "   2. Test the circuit breaker by clicking buttons"
    echo "   3. Enable failures and observe circuit breaker behavior"
    echo "   4. Check README.md for detailed testing scenarios"
    echo ""
    echo "🔍 View logs with: docker-compose logs -f"
    echo "🛑 Stop with: docker-compose down"
else
    echo ""
    echo "❌ Setup failed. Check logs with: docker-compose logs"
    exit 1
fi