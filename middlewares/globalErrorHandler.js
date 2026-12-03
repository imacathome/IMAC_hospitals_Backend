import logger from "../utils/logger.js";

/**
 * Global Express error handling middleware.
 */
export const globalErrorHandler = (err, req, res, next) => {
  let status = err.status || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
  let message = err.message || "Internal Server Error";

  if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
  } else if (err.name === "CastError") {
    status = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    message = `Duplicate value for ${field}`;
  }

  if (status >= 500) {
    logger.error("Unhandled server error", {
      path: req.originalUrl,
      method: req.method,
      message,
      stack: err.stack,
    });
  }

  res.status(status).json({
    success: false,
    status,
    message,
    ...(err.details ? { details: err.details } : {}),
    ...(process.env.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
};
