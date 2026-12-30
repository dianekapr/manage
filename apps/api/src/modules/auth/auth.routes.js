import { Router } from "express";
import { createLoginLimiter, requireAuth, requireCsrf } from "../../middleware/security.js";
import { validateBody } from "../../middleware/validate.js";
import * as controller from "./auth.controller.js";
import { loginSchema, setupSchema } from "./auth.validation.js";

export function authRoutes() {
  const router = Router();
  router.post("/login", createLoginLimiter(), validateBody(loginSchema), controller.login);
  router.get("/setup", controller.setupStatus);
  router.post("/setup", createLoginLimiter(), validateBody(setupSchema), controller.setup);
  router.get("/me", requireAuth, controller.me);
  router.post("/logout", requireAuth, requireCsrf, controller.logout);
  return router;
}
