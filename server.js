const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const passport = require('passport');
require('dotenv').config();

// Import routes
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');

// Import database connection
const connectDB = require('./src/config/database');
const mongoClient = require('./src/config/mongodb-client');

// Import passport config
require('./src/config/passport');

const app = express();

// Connect to MongoDB Atlas
connectDB().then(async () => {
  console.log('📦 Database connection established');
  
  // Optional: Test MongoDB Driver connection
  try {
    await mongoClient.connect();
    // await mongoClient.testConnection();
  } catch (error) {
    console.warn('⚠️ MongoDB Driver client connection failed (Mongoose will still work)');
  }
});

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api', limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'fintrix_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);

// Health check route with MongoDB status
app.get('/api/health', async (req, res) => {
  const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  
  res.json({ 
    status: 'OK',
    message: 'FinTrix API is running',
    timestamp: new Date().toISOString(),
    database: {
      status: mongoStatus,
      host: mongoose.connection.host,
      name: mongoose.connection.name
    }
  });
});

// Test database route
app.get('/api/test-db', async (req, res) => {
  try {
    // Test Mongoose connection
    const mongooseState = mongoose.connection.readyState;
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    
    // Test MongoDB Driver connection
    const db = mongoClient.getDb();
    const collections = await db.listCollections().toArray();
    
    res.json({
      mongoose: {
        status: states[mongooseState],
        host: mongoose.connection.host,
        name: mongoose.connection.name
      },
      driver: {
        collections: collections.map(c => c.name),
        databaseName: db.databaseName
      }
    });
  } catch (error) {
    res.status(500).json({ 
      error: 'Database test failed',
      message: error.message 
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5050;

const server = app.listen(PORT, () => {
  console.log(`\n🚀 Server running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`📝 API URL: http://localhost:${PORT}/api`);
  console.log(`🔍 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🧪 Test DB: http://localhost:${PORT}/api/test-db\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(async () => {
    await mongoose.connection.close();
    await mongoClient.close();
    console.log('HTTP server closed');
  });
});

module.exports = app;
