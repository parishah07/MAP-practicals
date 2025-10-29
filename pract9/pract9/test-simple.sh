#!/bin/bash

# Simple Circuit Breaker Test Script (Windows Compatible)
# Tests circuit breaker functionality without external dependencies

set -e

BASE_URL="http://localhost:3000"
BACKEND_URL="http://localhost:3001"

echo "🧪 Simple Circuit Breaker Testing"
echo "================================="

# Function to make HTTP request and check response
simple_test() {
    local description=$1
    local url=$2
    
    echo "📡 Testing: $description"
    echo "URL: $url"
    
    if curl -s -f "$url" > /dev/null 2>&1; then
        echo "✅ PASS: $description"
        curl -s "$url" | head -c 200
        echo ""
    else
        echo "❌ FAIL: $description"
    fi
    echo "----------------------------------------"
}

# Function to configure backend failures
configure_failures() {
    local enabled=$1
    local description=$2
    
    echo "⚙️  $description"
    
    if [ "$enabled" = "true" ]; then
        curl -s -X POST "$BACKEND_URL/api/failure-config" \
            -H "Content-Type: application/json" \
            -H "X-API-Key: backend-secret-key-2024" \
            -d '{"enabled": true, "type": "timeout", "duration": 5000, "errorRate": 0.8}' \
            > /dev/null 2>&1
    else
        curl -s -X POST "$BACKEND_URL/api/failure-config" \
            -H "Content-Type: application/json" \
            -H "X-API-Key: backend-secret-key-2024" \
            -d '{"enabled": false}' \
            > /dev/null 2>&1
    fi
    
    sleep 2
}

echo "🏥 Phase 1: Health Checks"
echo "========================="
simple_test "Frontend Health Check" "$BASE_URL/health"
simple_test "Backend Health Check" "$BACKEND_URL/health"

echo ""
echo "🟢 Phase 2: Normal Operation"
echo "============================"
configure_failures false "Ensuring backend is healthy"
simple_test "Get User by ID" "$BASE_URL/api/users/123"
simple_test "Get Users List" "$BASE_URL/api/users?page=1&limit=3"

echo ""
echo "🔴 Phase 3: Simulate Failures"
echo "============================="
configure_failures true "Enabling backend failures"

echo "Making requests that should trigger circuit breaker..."
for i in {1..5}; do
    echo "Request $i/5..."
    curl -s "$BASE_URL/api/users/test$i" > /dev/null 2>&1 || echo "Request failed (expected)"
    sleep 1
done

echo ""
echo "Testing fallback responses..."
simple_test "Fallback Response Test" "$BASE_URL/api/users/fallback-test"

echo ""
echo "🟢 Phase 4: Recovery"
echo "==================="
configure_failures false "Disabling backend failures"
echo "Waiting for circuit breaker to recover..."
sleep 10

simple_test "Recovery Test" "$BASE_URL/api/users/recovery-test"

echo ""
echo "📊 Phase 5: Monitoring"
echo "====================="
simple_test "Circuit Breaker Config" "$BASE_URL/api/circuit-breaker/config"
simple_test "Frontend Stats" "$BASE_URL/api/stats"

echo ""
echo "🎉 Testing Complete!"
echo "===================="
echo ""
echo "💡 Manual Testing:"
echo "• Open http://localhost:3000 in your browser"
echo "• Use the interactive buttons to test circuit breaker"
echo "• Enable/disable failures and observe behavior"
echo ""
echo "📊 Monitoring:"
echo "• Prometheus metrics: http://localhost:9090"
echo "• View logs: docker-compose logs -f"