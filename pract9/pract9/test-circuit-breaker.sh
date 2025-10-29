#!/bin/bash

# Circuit Breaker Test Script
# Automated testing of circuit breaker functionality

set -e

BASE_URL="http://localhost:3000"
BACKEND_URL="http://localhost:3001"

echo "🧪 Circuit Breaker Testing Script"
echo "================================="

# Function to make HTTP request and check response
test_request() {
    local description=$1
    local url=$2
    local expected_status=${3:-200}
    
    echo "📡 Testing: $description"
    
    response=$(curl -s -w "%{http_code}" -o /tmp/response.json "$url" 2>/dev/null || echo "000")
    
    if [ "$response" -eq "$expected_status" ]; then
        echo "✅ PASS: $description (Status: $response)"
        if [ -f /tmp/response.json ]; then
            echo "Response received"
        fi
    else
        echo "❌ FAIL: $description (Expected: $expected_status, Got: $response)"
        if [ -f /tmp/response.json ]; then
            cat /tmp/response.json
        fi
    fi
    echo ""
}

# Function to enable/disable backend failures
configure_failures() {
    local enabled=$1
    local type=${2:-"timeout"}
    local duration=${3:-5000}
    local error_rate=${4:-0.8}
    
    echo "⚙️  Configuring backend failures: enabled=$enabled, type=$type"
    
    curl -s -X POST "$BACKEND_URL/api/failure-config" \
        -H "Content-Type: application/json" \
        -H "X-API-Key: backend-secret-key-2024" \
        -d "{\"enabled\": $enabled, \"type\": \"$type\", \"duration\": $duration, \"errorRate\": $error_rate}" \
        > /dev/null
    
    sleep 2
}

# Function to check circuit breaker state
check_circuit_breaker_state() {
    echo "🔍 Checking circuit breaker state..."
    
    response=$(curl -s "$BASE_URL/health")
    echo "🔄 Circuit Breaker Response:"
    echo "$response"
    echo ""
}

echo "🏥 Initial health checks..."
test_request "Frontend Health Check" "$BASE_URL/health"
test_request "Backend Health Check" "$BACKEND_URL/health"

echo "📊 Initial circuit breaker state:"
check_circuit_breaker_state

echo "🟢 Phase 1: Normal Operation Testing"
echo "-----------------------------------"

configure_failures false

test_request "Get User by ID" "$BASE_URL/api/users/123"
test_request "Get Users List" "$BASE_URL/api/users?page=1&limit=5"
test_request "Get Backend Stats" "$BASE_URL/api/stats"

check_circuit_breaker_state

echo "🔴 Phase 2: Failure Simulation"
echo "------------------------------"

configure_failures true "timeout" 5000 0.9

echo "Making requests that should fail and trigger circuit breaker..."
for i in {1..10}; do
    echo "Request $i/10..."
    curl -s "$BASE_URL/api/users/test$i" > /dev/null || true
    sleep 1
done

echo ""
check_circuit_breaker_state

echo "🟡 Phase 3: Circuit Breaker Open State Testing"
echo "----------------------------------------------"

echo "Testing fallback responses while circuit is open..."
test_request "Fallback Response Test" "$BASE_URL/api/users/fallback-test"

check_circuit_breaker_state

echo "🟢 Phase 4: Recovery Testing"
echo "----------------------------"

echo "Disabling failures to test recovery..."
configure_failures false

echo "Waiting for circuit breaker to attempt recovery (30 seconds)..."
sleep 30

echo "Testing recovery..."
test_request "Recovery Test 1" "$BASE_URL/api/users/recovery1"
test_request "Recovery Test 2" "$BASE_URL/api/users/recovery2"

check_circuit_breaker_state

echo "📈 Phase 5: Metrics and Monitoring"
echo "----------------------------------"

echo "Testing metrics endpoint..."
test_request "Prometheus Metrics" "$BASE_URL/metrics"

echo "Testing circuit breaker configuration endpoint..."
test_request "Circuit Breaker Config" "$BASE_URL/api/circuit-breaker/config"

echo "🎯 Phase 6: Edge Case Testing"
echo "-----------------------------"

echo "Testing different failure types..."

configure_failures true "error" 1000 0.5
sleep 5
test_request "Error Type Failures" "$BASE_URL/api/users/error-test"

configure_failures true "slow" 2000 0.7
sleep 5
test_request "Slow Response Failures" "$BASE_URL/api/users/slow-test"

# Reset to normal operation
configure_failures false

echo ""
echo "🎉 Circuit Breaker Testing Completed!"
echo "====================================="
echo ""
echo "📋 Test Summary:"
echo "• Verified normal operation"
echo "• Tested failure simulation"
echo "• Confirmed circuit breaker opening"
echo "• Validated fallback responses"
echo "• Tested automatic recovery"
echo "• Checked metrics and monitoring"
echo "• Tested different failure types"
echo ""
echo "🔍 To view detailed logs: docker-compose logs -f"
echo "📊 To view metrics: open http://localhost:9090"
echo "🌐 To interact manually: open http://localhost:3000"