import dotenv from "dotenv";
dotenv.config();

import connectDB, { disconnectDB } from "./db.js";
import { seedDatabase } from "./seedData.js";
import logger from "../utils/logger.js";

const reset = process.argv.includes("--reset");

const run = async () => {
  try {
    await connectDB();
    const summary = await seedDatabase({ reset });
    logger.info(`Database seed completed (${reset ? "reset" : "upsert"})`, summary);
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    logger.error("Database seed failed", { message: error.message });
    process.exit(1);
  }
};

run();
