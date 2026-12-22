import dotenv from "dotenv";
dotenv.config();

import http from "http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";

import connectDB from "./db/db.js";
import logger from "./utils/logger.js";
import { configureCloudinary } from "./utils/cloudinary.js";
import { globalErrorHandler } from "./middlewares/globalErrorHandler.js";

import publicRoutes from "./routes/publicRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import leadRoutes from "./routes/leadRoutes.js";
import blogRoutes from "./routes/blogRoutes.js";
import cmsRoutes from "./routes/cmsRoutes.js";
import automationRoutes from "./routes/automationRoutes.js";
import auditRoutes from "./routes/auditRoutes.js";
import { ensureSuperUserExists } from "./services/authService.js";
import { startExotelSyncScheduler } from "./services/exotelService.js";

const app = express();
const server = http.createServer(app);
app.set("trust proxy", 1);

configureCloudinary();

const defaultAllowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "https://imac-hospitals-cms.netlify.app",
  "https://imac-hospitals-kph3.netlify.app",
  "https://imac-hospitals.netlify.app",
  "https://cms.imacathome.co.in",
  "https://imacathome.co.in",
  "https://www.imacathome.co.in",
  "https://imacathome.com",
  "https://www.imacathome.com",
  "https://dev.imacathome.co.in",
];

const envAllowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const allowedOrigins = new Set([...defaultAllowedOrigins, ...envAllowedOrigins]);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(
  cors({
    origin(origin, callback) {
      const normalized = origin ? origin.trim().replace(/\/$/, "") : "";
      if (!origin || allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests from this IP. Please try again later." },
  })
);

app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "IMAC At Home Backend API",
    status: "running",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

/* Public website APIs (IMAC) */
app.use("/api/public", publicRoutes);

/* Admin & CMS Console APIs (IMAC-CMS) */
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/cms", cmsRoutes);
app.use("/api/automations", automationRoutes);
app.use("/api/audit-logs", auditRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    status: 404,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(globalErrorHandler);

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await connectDB();
    await ensureSuperUserExists();
    startExotelSyncScheduler();
    server.listen(PORT, () => {
      logger.info(`IMAC-Backend listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Failed to start IMAC-Backend", { message: error.message });
    process.exit(1);
  }
};

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled Rejection", { reason: String(reason) });
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught Exception", { message: error.message, stack: error.stack });
});

startServer();

export default app;
