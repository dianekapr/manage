import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { db } from "../../services/db.js";
import { id } from "../../utils/schema.js";
import { observationSchema } from "./market.validation.js";

// Plain create, list and delete: there is no business logic to put in a service.
const router = Router();
router.get("/observations", async (req, res) => {
  const cardVariantId = id.parse(req.query.cardVariantId);
  const data = await db.marketObservation.findMany({
    where: { cardVariantId },
    orderBy: [{ observedOn: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  res.json({ data });
});
router.post("/observations", validateBody(observationSchema), async (req, res) =>
  res.status(201).json({ data: await db.marketObservation.create({ data: req.body }) }),
);
router.delete("/observations/:id", async (req, res) => {
  await db.marketObservation.delete({ where: { id: req.params.id } });
  res.json({ data: { ok: true } });
});
export default router;
