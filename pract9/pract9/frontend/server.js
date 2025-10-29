const express = require('express');
const axios = require('axios');
const CircuitBreaker = require('opossum');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { v4: uuidv4 } = require('uuid');
const client = require('prom-client');

const app = express();
const PORT = process.env.PORT || 3000;

// Prometheus metrics
const register = new client.Registry();
client.collectDefaultMetrics({ register });

// Custom metrics
const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_ms',
  help: 'Duration of HTTP requests in ms',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 5, 15, 50, 100, 500]
});

const circuitBreakerMetrics = new client.Gauge({
  name: 'circuit_breaker_state',
  help: 'Circuit breaker state (0=closed, 1=open, 2=half-open)',
  labelNames: ['service']
});

const requestCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status']
});

register.registerMetric(httpRequestDuration);
register.registerMetric(circuitBreakerMetrics);
register.registerMetric(requestCounter);

// Security middleware with CSP configuration for the demo dashboard
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"], // Only allow scripts from same origin
      scriptSrcAttr: ["'none'"], // Block inline event handlers (more secure)
      styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles for demo
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());
app.use(express.static('public'));

// Backend service configuration
const BACKEND_URL = process.env.BACKEND_URL || 'http://backend:3001';
const BACKEND_API_KEY = process.env.BACKEND_API_KEY || 'backend-secret-key-2024';

// Circuit breaker configuration
const circuitBreakerOptions = {
  timeout: parseInt(process.env.CB_TIMEOUT) || 3000, // 3 seconds
  errorThresholdPercentage: parseInt(process.env.CB_ERROR_THRESHOLD) || 50, // 50%
  resetTimeout: parseInt(process.env.CB_RESET_TIMEOUT) || 30000, // 30 seconds
  rollingCountTimeout: parseInt(process.env.CB_ROLLING_TIMEOUT) || 10000, // 10 seconds
  rollingCountBuckets: parseInt(process.env.CB_ROLLING_BUCKETS) || 10,
  name: 'backendService',
  group: 'backend-calls'
};

// HTTP client configuration
const httpClient = axios.create({
  baseURL: BACKEND_URL,
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': BACKEND_API_KEY
  }
});

// Circuit breaker for backend calls
const backendCircuitBreaker = new CircuitBreaker(callBackend, circuitBreakerOptions);

// Circuit breaker event listeners for monitoring
backendCircuitBreaker.on('open', () => {
  console.log(`[${new Date().toISOString()}] Circuit breaker OPENED`);
  circuitBreakerMetrics.set({ service: 'backend' }, 1);
});

backendCircuitBreaker.on('halfOpen', () => {
  console.log(`[${new Date().toISOString()}] Circuit breaker HALF-OPEN`);
  circuitBreakerMetrics.set({ service: 'backend' }, 2);
});

backendCircuitBreaker.on('close', () => {
  console.log(`[${new Date().toISOString()}] Circuit breaker CLOSED`);
  circuitBreakerMetrics.set({ service: 'backend' }, 0);
});

backendCircuitBreaker.on('success', (result) => {
  console.log(`[${new Date().toISOString()}] Circuit breaker SUCCESS`);
});

backendCircuitBreaker.on('failure', (error) => {
  console.log(`[${new Date().toISOString()}] Circuit breaker FAILURE:`, error.message);
});

backendCircuitBreaker.on('timeout', () => {
  console.log(`[${new Date().toISOString()}] Circuit breaker TIMEOUT`);
});

backendCircuitBreaker.on('reject', () => {
  console.log(`[${new Date().toISOString()}] Circuit breaker REJECTED request`);
});

// Fallback function for circuit breaker
backendCircuitBreaker.fallback((error, args) => {
  console.log(`[${new Date().toISOString()}] Circuit breaker FALLBACK triggered:`, error.message);
  return {
    success: false,
    data: null,
    fallback: true,
    error: 'Service temporarily unavailable',
    message: 'Using fallback response due to backend service issues',
    timestamp: new Date().toISOString()
  };
});

// Core function to call backend service
async function callBackend(endpoint, options = {}) {
  const startTime = Date.now();
  
  try {
    const response = await httpClient({
      url: endpoint,
      method: options.method || 'GET',
      data: options.data,
      params: options.params
    });
    
    const duration = Date.now() - startTime;
    httpRequestDuration.observe(
      { method: options.method || 'GET', route: endpoint, status_code: response.status },
      duration
    );
    
    return response.data;
  } catch (error) {
    const duration = Date.now() - startTime;
    const statusCode = error.response?.status || 500;
    
    httpRequestDuration.observe(
      { method: options.method || 'GET', route: endpoint, status_code: statusCode },
      duration
    );
    
    throw error;
  }
}

// Middleware for request metrics
app.use((req, res, next) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    httpRequestDuration.observe(
      { method: req.method, route: req.route?.path || req.path, status_code: res.statusCode },
      duration
    );
    requestCounter.inc({ method: req.method, route: req.route?.path || req.path, status: res.statusCode });
  });
  
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'frontend',
    circuitBreaker: {
      state: backendCircuitBreaker.opened ? 'open' : backendCircuitBreaker.halfOpen ? 'half-open' : 'closed',
      stats: backendCircuitBreaker.stats
    }
  });
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

// Main dashboard route
app.get('/', (req, res) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>Circuit Breaker Demo - Frontend</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .container { max-width: 800px; margin: 0 auto; }
            .status { padding: 10px; margin: 10px 0; border-radius: 5px; }
            .status.healthy { background-color: #d4edda; border: 1px solid #c3e6cb; }
            .status.unhealthy { background-color: #f8d7da; border: 1px solid #f5c6cb; }
            .status.fallback { background-color: #fff3cd; border: 1px solid #ffeaa7; }
            button { padding: 10px 15px; margin: 5px; cursor: pointer; }
            .controls { margin: 20px 0; }
            pre { background-color: #f8f9fa; padding: 15px; border-radius: 5px; overflow-x: auto; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Circuit Breaker Demo - Frontend Service</h1>
            
            <div id="status" class="status">
                <strong>Circuit Breaker Status:</strong> <span id="cb-status">Unknown</span><br>
                <strong>Backend Health:</strong> <span id="backend-health">Unknown</span>
            </div>
            
            <div class="controls">
                <h3>Test Circuit Breaker</h3>
                <button id="btn-user">Get User (ID: 123)</button>
                <button id="btn-users">Get Users List</button>
                <button id="btn-stats">Get Backend Stats</button>
                <button id="btn-enable-failures">Enable Backend Failures</button>
                <button id="btn-disable-failures">Disable Backend Failures</button>
                <button id="btn-refresh">Refresh Status</button>
            </div>
            
            <div>
                <h3>Response:</h3>
                <pre id="response">Click a button to test the circuit breaker...</pre>
            </div>
        </div>

        <script src="/app.js"></script>
    </body>
    </html>
  `;
  
  res.send(html);
});

// API Routes that use circuit breaker

// Get user by ID
app.get('/api/users/:id', async (req, res) => {
  const userId = req.params.id;
  const requestId = uuidv4();
  
  console.log(`[${new Date().toISOString()}] Request ${requestId}: GET /api/users/${userId}`);
  
  try {
    const result = await backendCircuitBreaker.fire(`/api/users/${userId}`);
    
    if (result.fallback) {
      // Return cached or default data
      result.data = {
        id: userId,
        name: `Cached User ${userId}`,
        email: `cached-user${userId}@example.com`,
        role: 'user',
        cached: true,
        timestamp: new Date().toISOString()
      };
    }
    
    res.json({
      ...result,
      requestId: requestId,
      source: result.fallback ? 'fallback' : 'backend'
    });
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Request ${requestId}: Error -`, error.message);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      message: error.message,
      requestId: requestId
    });
  }
});

// Get users list
app.get('/api/users', async (req, res) => {
  const requestId = uuidv4();
  const page = req.query.page || 1;
  const limit = req.query.limit || 10;
  
  console.log(`[${new Date().toISOString()}] Request ${requestId}: GET /api/users`);
  
  try {
    const result = await backendCircuitBreaker.fire('/api/users', {
      method: 'GET',
      params: { page, limit }
    });
    
    if (result.fallback) {
      // Return cached or default data
      result.data = Array.from({ length: limit }, (_, i) => ({
        id: i + 1,
        name: `Cached User ${i + 1}`,
        email: `cached-user${i + 1}@example.com`,
        role: 'user',
        cached: true
      }));
      result.pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total: 50
      };
    }
    
    res.json({
      ...result,
      requestId: requestId,
      source: result.fallback ? 'fallback' : 'backend'
    });
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Request ${requestId}: Error -`, error.message);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      message: error.message,
      requestId: requestId
    });
  }
});

// Proxy backend stats
app.get('/api/stats', async (req, res) => {
  const requestId = uuidv4();
  
  try {
    const result = await backendCircuitBreaker.fire('/api/stats');
    
    if (result.fallback) {
      result.data = {
        status: 'fallback',
        message: 'Backend statistics unavailable',
        timestamp: new Date().toISOString()
      };
    }
    
    res.json({
      ...result,
      requestId: requestId,
      source: result.fallback ? 'fallback' : 'backend',
      frontend: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        circuitBreaker: {
          state: backendCircuitBreaker.opened ? 'open' : backendCircuitBreaker.halfOpen ? 'half-open' : 'closed',
          stats: backendCircuitBreaker.stats
        }
      }
    });
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Request ${requestId}: Error -`, error.message);
    res.status(500).json({
      success: false,
      error: 'Internal Server Error',
      message: error.message,
      requestId: requestId
    });
  }
});

// Proxy failure configuration
app.get('/api/backend/failure-config', async (req, res) => {
  try {
    const result = await backendCircuitBreaker.fire('/api/failure-config');
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Could not retrieve failure configuration',
      message: error.message
    });
  }
});

app.post('/api/backend/failure-config', async (req, res) => {
  try {
    const result = await backendCircuitBreaker.fire('/api/failure-config', {
      method: 'POST',
      data: req.body
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Could not update failure configuration',
      message: error.message
    });
  }
});

// Circuit breaker configuration endpoint
app.get('/api/circuit-breaker/config', (req, res) => {
  res.json({
    success: true,
    config: circuitBreakerOptions,
    currentStats: backendCircuitBreaker.stats,
    state: {
      opened: backendCircuitBreaker.opened,
      halfOpen: backendCircuitBreaker.halfOpen,
      closed: !backendCircuitBreaker.opened && !backendCircuitBreaker.halfOpen
    }
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested resource was not found'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Frontend service running on port ${PORT}`);
  console.log(`Backend URL: ${BACKEND_URL}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('Circuit Breaker Configuration:', circuitBreakerOptions);
});