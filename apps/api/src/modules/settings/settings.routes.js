import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { getSettings, updateSettings } from "./settings.service.js";
import { settingsSchema } from "./settings.validation.js";

const router = Router();
router.get("/", async (req, res) => res.json({ data: await getSettings() }));
router.put("/", validateBody(settingsSchema), async (req, res) =>
  res.json({ data: await updateSettings(req.session.userId, req.body) }),
);
export default router;
