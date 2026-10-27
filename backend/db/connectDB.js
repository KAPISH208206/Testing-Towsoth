const mongoose = require("mongoose");

/**
 * connectDB — Connects to the configured MongoDB database.
 * Called once at server startup.
 */
const connectDB = async () => {
  const isTest = process.env.NODE_ENV === "test";
  const mongoUri = isTest ? process.env.MONGO_TEST_URI : process.env.MONGO_URI;

  if (!mongoUri) {
    const variable = isTest ? "MONGO_TEST_URI" : "MONGO_URI";
    console.error(`MongoDB configuration error: ${variable} is required.`);
    process.exit(1);
    return;
  }

  if (isTest) {
    let databaseName;
    try {
      databaseName = new URL(mongoUri).pathname.replace(/^\//, "").split("/")[0];
    } catch {
      console.error("MongoDB test configuration error: MONGO_TEST_URI is invalid.");
      process.exit(1);
      return;
    }
    if (!/(^|[-_])(test|testing|e2e)([-_]|$)/i.test(databaseName)) {
      console.error("MongoDB test configuration error: test database name must include test, testing, or e2e.");
      process.exit(1);
      return;
    }
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      // these options silence deprecation warnings
    });
    console.log(`✅  MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection failed${isTest ? " for the configured test database" : ""}. Check the database service and environment configuration.`);
    process.exit(1); // stop the server if DB fails
  }
};

module.exports = connectDB;
