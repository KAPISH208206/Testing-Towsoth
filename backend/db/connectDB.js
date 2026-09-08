const mongoose = require("mongoose");

/**
 * connectDB — Connects to MongoDB using MONGO_URI from .env
 * Called once at server startup.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // these options silence deprecation warnings
    });
    console.log(`✅  MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌  MongoDB connection error: ${error.message}`);
    process.exit(1); // stop the server if DB fails
  }
};

module.exports = connectDB;
