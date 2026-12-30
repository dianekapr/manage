import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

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
  if (err.type === "entity.parse.failed" || err.type === "entity.too.large") {
    return res
      .status(err.status)
      .json({ error: { code: "BAD_REQUEST", message: "Unreadable request body" } });
  }
  logger.error({ err }, "Unhandled error");
  return res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
}
