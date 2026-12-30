import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { imageRoutes } from "../../services/image-routes.js";
import * as service from "./catalog.service.js";
import * as v from "./catalog.validation.js";

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ data });

router.get("/lookups", async (req, res) => send(res, await service.lookups()));
router.post("/members", validateBody(v.memberSchema), async (req, res) =>
  send(res, await service.createMember(req.body), 201),
);
router.put("/members/:id", validateBody(v.memberSchema), async (req, res) =>
  send(res, await service.updateMember(req.params.id, req.body)),
);
router.put("/units/:id", validateBody(v.unitSchema), async (req, res) =>
  send(res, await service.updateUnit(req.params.id, req.body)),
);
router.post("/units", validateBody(v.unitSchema), async (req, res) =>
  send(res, await service.createUnit(req.body), 201),
);
router.put("/eras/:id", validateBody(v.eraSchema), async (req, res) =>
  send(res, await service.updateEra(req.params.id, req.body)),
);
router.post("/eras", validateBody(v.eraSchema), async (req, res) =>
  send(res, await service.createEra(req.body), 201),
);

router.get("/variants", async (req, res) =>
  res.json(await service.listVariants(v.variantQuery.parse(req.query))),
);
router.post("/variants", validateBody(v.variantSchema), async (req, res) =>
  send(res, await service.createVariant(req.body), 201),
);
router.get("/variants/:id", async (req, res) => send(res, await service.getVariant(req.params.id)));
router.put("/variants/:id", validateBody(v.variantSchema), async (req, res) =>
  send(res, await service.updateVariant(req.params.id, req.body)),
);
router.delete("/variants/:id", async (req, res) => {
  await service.deleteVariant(req.params.id);
  send(res, { ok: true });
});
router.use(
  "/variants/:id/image",
  imageRoutes({ model: "cardVariant", field: () => "referenceImagePath" }),
);
export default router;
