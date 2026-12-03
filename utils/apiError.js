/**
 * Standard operational error with HTTP status code.
 */
export class ApiError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
