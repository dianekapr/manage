/** Replaces req.body with the parsed value; ZodError is handled centrally. */
export const validateBody = (schema) => (req, res, next) => {
  req.body = schema.parse(req.body ?? {});
  next();
};
