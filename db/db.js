import mongoose from "mongoose";
import dotenv from "dotenv";
import logger from "../utils/logger.js";

dotenv.config();

/**
 * Connect to MongoDB using MONGODB_URI.
 */
const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    logger.error("MONGODB_URI is not defined in environment variables.");
    throw new Error("MONGODB_URI is required");
  }

  try {
    const conn = await mongoose.connect(uri);
    logger.info(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    logger.error("MongoDB connection error:", { message: error.message });
    throw error;
  }
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
};

export default connectDB;
