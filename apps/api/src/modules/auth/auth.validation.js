import { z } from "zod";

const MIN_PASSWORD = 5;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export const setupSchema = loginSchema.extend({
  password: z.string().min(MIN_PASSWORD, `At least ${MIN_PASSWORD} characters`).max(200),
});
