const mongoose = require('mongoose');
const { MongoClient, ServerApiVersion } = require('mongodb');

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI;
    
    if (!uri) {
      throw new Error('MONGODB_URI is not defined in .env file');
    }

    console.log('🔌 Attempting to connect to MongoDB Atlas...');
    
    // MongoDB Driver connection options - FIXED: removed conflicting options
    const clientOptions = {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
      tls: true,
      tlsAllowInvalidCertificates: true,  // Use this OR tlsInsecure, not both
      // tlsInsecure: true,  // <-- REMOVE THIS LINE if it exists
      family: 4,
      connectTimeoutMS: 30000,
      socketTimeoutMS: 45000,
    };

    // First test with MongoDB Driver
    const client = new MongoClient(uri, clientOptions);

    try {
      console.log('📡 Testing connection with MongoDB Driver...');
      await client.connect();
      
      // Send a ping to confirm connection
      await client.db("admin").command({ ping: 1 });
      console.log("✅ Successfully connected to MongoDB Atlas!");
      
    } catch (pingError) {
      console.error('❌ MongoDB Driver connection failed:', pingError.message);
      throw pingError;
    } finally {
      await client.close();
    }

    // Mongoose connection options - FIXED: removed conflicting options
    const mongooseOptions = {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      tls: true,
      tlsAllowInvalidCertificates: true,  // Use this
      // tlsInsecure: true,  // <-- REMOVE THIS LINE if it exists
      family: 4,
      connectTimeoutMS: 30000,
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 30000,
    };

    console.log('📦 Establishing Mongoose connection...');
    const conn = await mongoose.connect(uri, mongooseOptions);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`📊 Database: ${conn.connection.name}`);
    console.log(`🔄 Connection state: ${conn.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);

    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB reconnected');
    });

    return conn;

  } catch (error) {
    console.error('❌ Error connecting to MongoDB:', error.message);
    console.log('\n🔧 Troubleshooting steps:');
    console.log('1. Check if your password is correct');
    console.log('2. Go to MongoDB Atlas → Network Access → Add your current IP');
    console.log('3. Make sure the database user has read/write permissions');
    console.log('4. Try the connection string in MongoDB Compass to test');
    process.exit(1);
  }
};

module.exports = connectDB;