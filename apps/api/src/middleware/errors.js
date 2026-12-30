import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const PRISMA_ERRORS = {
  P2002: [409, "CONFLICT", "That record already exists"],
  P2003: [409, "IN_USE", "This is linked to other records and cannot be changed that way"],
  P2025: [404, "NOT_FOUND", "Record not found"],
};

export function notFound(req, res, next) {
  next(new AppError(404, "NOT_FOUND", "Not found"));
}

// Express identifies error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join("."), i.message]));
    return res
      .status(400)
      .json({ error: { code: "VALIDATION", message: "Invalid input", fields } });
  }
  if (err instanceof AppError) {
    return res
      .status(err.status)
      .json({ error: { code: err.code, message: err.message, fields: err.fields } });
  }
  if (PRISMA_ERRORS[err.code]) {
    const [status, code, message] = PRISMA_ERRORS[err.code];
    return res.status(status).json({ error: { code, message } });
  }
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: { code: "TOO_LARGE", message: "The file is too large" } });
  }
  if (err.name === "MulterError") {
    return res.status(400).json({ error: { code: "BAD_UPLOAD", message: "Upload one image file" } });
  }
  if (err.type === "entity.parse.failed" || err.type === "entity.too.large") {
    return res
      .status(err.status)
      .json({ error: { code: "BAD_REQUEST", message: "Unreadable request body" } });
  }
  logger.error({ err }, "Unhandled error");
  return res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
}
