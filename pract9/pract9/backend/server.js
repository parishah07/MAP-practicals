const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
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

// API Key validation middleware
const validateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  const validApiKey = process.env.API_KEY || 'backend-secret-key-2024';
  
  if (!apiKey || apiKey !== validApiKey) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Valid API key required'
    });
  }
  
  next();
};

// Apply API key validation to all protected routes
app.use('/api', validateApiKey);

// Simulation state
let failureMode = {
  enabled: false,
  type: 'timeout', // 'timeout', 'error', 'slow'
  duration: 5000,
  errorRate: 0.5 // 50% failure rate
};

// Health check endpoint (no auth required)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'backend'
  });
});

// Get user data - main business endpoint
app.get('/api/users/:id', async (req, res) => {
  const userId = req.params.id;
  const requestId = uuidv4();
  
  console.log(`[${new Date().toISOString()}] Request ${requestId}: GET /api/users/${userId}`);
  
  try {
    // Simulate failure scenarios
    if (failureMode.enabled) {
      await simulateFailure(requestId);
    }
    
    // Simulate normal processing time
    await new Promise(resolve => setTimeout(resolve, Math.random() * 200 + 100));
    
    const userData = {
      id: userId,
      name: `User ${userId}`,
      email: `user${userId}@example.com`,
      role: Math.random() > 0.5 ? 'admin' : 'user',
      createdAt: new Date().toISOString(),
      requestId: requestId
    };
    
    console.log(`[${new Date().toISOString()}] Request ${requestId}: Success`);
    res.json({
      success: true,
      data: userData,
      requestId: requestId
    });
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Request ${requestId}: Error -`, error.message);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message,
      requestId: requestId
    });
  }
});

// Get all users with pagination
app.get('/api/users', async (req, res) => {
  const requestId = uuidv4();
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  
  console.log(`[${new Date().toISOString()}] Request ${requestId}: GET /api/users?page=${page}&limit=${limit}`);
  
  try {
    if (failureMode.enabled) {
      await simulateFailure(requestId);
    }
    
    await new Promise(resolve => setTimeout(resolve, Math.random() * 300 + 200));
    
    const users = Array.from({ length: limit }, (_, i) => ({
      id: (page - 1) * limit + i + 1,
      name: `User ${(page - 1) * limit + i + 1}`,
      email: `user${(page - 1) * limit + i + 1}@example.com`,
      role: Math.random() > 0.5 ? 'admin' : 'user'
    }));
    
    console.log(`[${new Date().toISOString()}] Request ${requestId}: Success`);
    res.json({
      success: true,
      data: users,
      pagination: {
        page: page,
        limit: limit,
        total: 100 // Simulated total
      },
      requestId: requestId
    });
    
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Request ${requestId}: Error -`, error.message);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message,
      requestId: requestId
    });
  }
});

// Configuration endpoints for failure simulation
app.get('/api/failure-config', (req, res) => {
  res.json({
    success: true,
    config: failureMode
  });
});

app.post('/api/failure-config', (req, res) => {
  const { enabled, type, duration, errorRate } = req.body;
  
  if (enabled !== undefined) failureMode.enabled = enabled;
  if (type !== undefined) failureMode.type = type;
  if (duration !== undefined) failureMode.duration = duration;
  if (errorRate !== undefined) failureMode.errorRate = errorRate;
  
  console.log(`[${new Date().toISOString()}] Failure mode updated:`, failureMode);
  
  res.json({
    success: true,
    message: 'Failure configuration updated',
    config: failureMode
  });
});

// Statistics endpoint
app.get('/api/stats', (req, res) => {
  res.json({
    success: true,
    data: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      pid: process.pid,
      timestamp: new Date().toISOString(),
      failureMode: failureMode
    }
  });
});

// Simulate different types of failures
async function simulateFailure(requestId) {
  if (Math.random() > failureMode.errorRate) {
    return; // No failure this time
  }
  
  console.log(`[${new Date().toISOString()}] Request ${requestId}: Simulating ${failureMode.type} failure`);
  
  switch (failureMode.type) {
    case 'timeout':
      // Simulate a timeout by delaying response
      await new Promise(resolve => setTimeout(resolve, failureMode.duration));
      break;
      
    case 'error':
      // Throw an error
      throw new Error(`Simulated ${failureMode.type} failure`);
      
    case 'slow':
      // Simulate slow response
      await new Promise(resolve => setTimeout(resolve, failureMode.duration / 2));
      break;
      
    default:
      throw new Error('Unknown failure type');
  }
}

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
  console.log(`Backend service running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`API Key: ${process.env.API_KEY || 'backend-secret-key-2024'}`);
});