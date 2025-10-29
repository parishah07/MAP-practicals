# Circuit Breaker Microservices Demo

A comprehensive demonstration of microservices architecture implementing the **Circuit Breaker Pattern** for resilience and fault tolerance. This project showcases how to build resilient distributed systems that gracefully handle service failures.

## 🏗️ Architecture Overview

```
┌─────────────────┐    HTTP/API     ┌─────────────────┐
│   Frontend      │ ──────────────► │   Backend       │
│   Service       │                 │   Service       │
│   (Port 3000)   │ ◄────────────── │   (Port 3001)   │
│                 │                 │                 │
│ ┌─────────────┐ │                 │ ┌─────────────┐ │
│ │Circuit      │ │                 │ │Failure      │ │
│ │Breaker      │ │                 │ │Simulator    │ │
│ │(opossum)    │ │                 │ │             │ │
│ └─────────────┘ │                 │ └─────────────┘ │
└─────────────────┘                 └─────────────────┘
         │                                   │
         └─────────── Docker Network ────────┘
                    (circuit-breaker-network)
```

### Key Components

- **Frontend Service**: Express.js application with Opossum circuit breaker
- **Backend Service**: Express.js API with configurable failure simulation
- **Circuit Breaker**: Opossum library providing fault tolerance
- **Security**: API key-based authentication between services
- **Monitoring**: Prometheus metrics and comprehensive logging
- **Containerization**: Docker containers with health checks

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Git

### 1. Clone and Setup

```bash
# Clone the repository
cd pract9

# Copy environment configuration
cp .env.example .env

# Start all services
docker-compose up --build
```

### 2. Access the Application

- **Frontend Dashboard**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Prometheus Metrics**: http://localhost:9090

## 📋 Features

### Circuit Breaker Implementation

- **Library**: Opossum (Node.js circuit breaker)
- **Failure Detection**: Monitors error rates and timeouts
- **State Management**: CLOSED → OPEN → HALF-OPEN states
- **Fallback Responses**: Graceful degradation with cached data
- **Configurable Thresholds**: Error percentage, timeout, and reset intervals

### Security Features

- **API Key Authentication**: Service-to-service security
- **Helmet.js**: Security headers and protection
- **CORS Configuration**: Cross-origin resource sharing
- **Input Validation**: Request sanitization

### Monitoring & Observability

- **Prometheus Metrics**: Request duration, error rates, circuit breaker state
- **Health Checks**: Service health monitoring
- **Comprehensive Logging**: Structured logging with timestamps
- **Request Tracing**: Unique request IDs for debugging

## 🔧 Configuration

### Circuit Breaker Settings

| Parameter | Default | Description |
|-----------|---------|-------------|
| `CB_TIMEOUT` | 3000ms | Request timeout threshold |
| `CB_ERROR_THRESHOLD` | 50% | Error percentage to open circuit |
| `CB_RESET_TIMEOUT` | 30000ms | Time to wait before trying half-open |
| `CB_ROLLING_TIMEOUT` | 10000ms | Rolling window duration |
| `CB_ROLLING_BUCKETS` | 10 | Number of buckets in rolling window |

### Environment Variables

```bash
# Circuit Breaker Configuration
CB_TIMEOUT=3000
CB_ERROR_THRESHOLD=50
CB_RESET_TIMEOUT=30000
CB_ROLLING_TIMEOUT=10000
CB_ROLLING_BUCKETS=10

# Service Configuration
BACKEND_URL=http://backend:3001
BACKEND_API_KEY=backend-secret-key-2024
NODE_ENV=production

# Port Configuration
FRONTEND_PORT=3000
BACKEND_PORT=3001
```

## 🧪 Testing Circuit Breaker Behavior

### Scenario 1: Normal Operation

1. Open http://localhost:3000
2. Click "Get User (ID: 123)" - should return successfully
3. Click "Get Users List" - should return successfully
4. Observe circuit breaker status: **CLOSED** (healthy)

### Scenario 2: Simulate Backend Failures

1. Click "Enable Backend Failures" button
2. Try "Get User" requests - observe failures
3. Watch circuit breaker state change: **CLOSED** → **OPEN**
4. Notice fallback responses being returned
5. Wait 30 seconds and observe: **OPEN** → **HALF-OPEN**

### Scenario 3: Service Recovery

1. Click "Disable Backend Failures"
2. Try requests again - should succeed
3. Watch circuit breaker return to **CLOSED** state

### Automated Testing

```bash
# Simple test (no dependencies required)
bash test-simple.sh

# Full test (requires jq - JSON processor)
bash test-circuit-breaker.sh
```

### Manual Testing via API

```bash
# Check service health
curl http://localhost:3000/health
curl http://localhost:3001/health

# Test user endpoints
curl http://localhost:3000/api/users/123
curl http://localhost:3000/api/users?page=1&limit=5

# Enable backend failures
curl -X POST http://localhost:3001/api/failure-config \
  -H "Content-Type: application/json" \
  -H "X-API-Key: backend-secret-key-2024" \
  -d '{"enabled": true, "type": "timeout", "duration": 5000, "errorRate": 0.8}'

# Check circuit breaker config
curl http://localhost:3000/api/circuit-breaker/config
```

## 📊 Monitoring

### Prometheus Metrics

Access Prometheus at http://localhost:9090 and query:

```promql
# Circuit breaker state (0=closed, 1=open, 2=half-open)
circuit_breaker_state

# HTTP request duration
rate(http_request_duration_ms_sum[5m])

# Error rate
rate(http_requests_total{status!~"2.."}[5m]) / rate(http_requests_total[5m])

# Request volume
rate(http_requests_total[5m])
```

### Application Metrics

Frontend service exposes metrics at `/metrics`:

```bash
curl http://localhost:3000/metrics
```

## 🐳 Docker Commands

```bash
# Build and start all services
docker-compose up --build

# Start in background
docker-compose up -d

# View logs
docker-compose logs -f frontend
docker-compose logs -f backend

# Scale frontend service
docker-compose up --scale frontend=3

# Stop all services
docker-compose down

# Clean up everything
docker-compose down -v --rmi all
```

## 🛠️ Local Development

### Running Without Docker

1. **Backend Service**:
```bash
cd backend
npm install
npm start
# Runs on http://localhost:3001
```

2. **Frontend Service**:
```bash
cd frontend
npm install
BACKEND_URL=http://localhost:3001 npm start
# Runs on http://localhost:3000
```

### Development Scripts

```bash
# Install dependencies for all services
cd backend && npm install
cd ../frontend && npm install

# Run with hot reload
cd backend && npm run dev
cd frontend && npm run dev
```

## 📈 Failure Simulation Types

The backend service supports various failure types:

### 1. Timeout Failures
```json
{
  "enabled": true,
  "type": "timeout",
  "duration": 5000,
  "errorRate": 0.7
}
```

### 2. Error Responses
```json
{
  "enabled": true,
  "type": "error",
  "errorRate": 0.8
}
```

### 3. Slow Responses
```json
{
  "enabled": true,
  "type": "slow",
  "duration": 2000,
  "errorRate": 0.5
}
```

## 🔍 Troubleshooting

### Common Issues

1. **Services not starting**:
   - Check Docker daemon is running
   - Verify ports 3000, 3001, 9090 are available
   - Run `docker-compose logs` for detailed error messages

2. **Circuit breaker not opening**:
   - Verify failure simulation is enabled
   - Check error threshold configuration
   - Monitor request volume (circuit breaker needs minimum requests)

3. **API key errors**:
   - Ensure `BACKEND_API_KEY` matches between services
   - Check service environment variables

### Debug Commands

```bash
# Check service health
docker-compose exec frontend wget -qO- http://localhost:3000/health
docker-compose exec backend wget -qO- http://localhost:3001/health

# Check network connectivity
docker-compose exec frontend ping backend

# View environment variables
docker-compose exec frontend env | grep CB_
```

## 📚 Educational Notes

### Circuit Breaker Pattern Benefits

1. **Prevents Cascade Failures**: Stops failing calls from overwhelming downstream services
2. **Fast Failure**: Immediate response when service is known to be down
3. **Automatic Recovery**: Self-healing when downstream service recovers
4. **Resource Protection**: Prevents thread/connection pool exhaustion

### States Explained

- **CLOSED**: Normal operation, requests pass through
- **OPEN**: Service is failing, requests are rejected immediately
- **HALF-OPEN**: Testing if service has recovered

### Key Metrics to Monitor

- **Error Rate**: Percentage of failed requests
- **Response Time**: Request duration distribution
- **Circuit Breaker State**: Current state and transitions
- **Fallback Usage**: How often fallbacks are triggered

## 🎯 Learning Objectives

After completing this demo, you should understand:

1. How circuit breakers prevent cascade failures
2. When and why circuit breakers open/close
3. How to implement fallback strategies
4. Service-to-service security practices
5. Monitoring and observability in microservices
6. Docker containerization and orchestration

## 📄 License

MIT License - feel free to use this for educational purposes.

## 🤝 Contributing

This is an educational project. Suggestions for improvements are welcome!