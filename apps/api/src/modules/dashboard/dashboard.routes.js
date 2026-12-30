import { Router } from "express";
import { z } from "zod";
import { dayOrNull } from "../../utils/schema.js";
import { getDashboard } from "./dashboard.service.js";

const query = z.object({ from: dayOrNull, to: dayOrNull });
const router = Router();
router.get("/", async (req, res) => res.json({ data: await getDashboard(query.parse(req.query)) }));
export default router;
