import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { imageRoutes } from "../../services/image-routes.js";
import { sendCsv } from "../../utils/csv.js";
import * as service from "./inventory.service.js";
import * as v from "./inventory.validation.js";

const router = Router();
const send = (res, data) => res.json({ data });
const userId = (req) => req.session.userId;

router.get("/export.csv", async (req, res) =>
  sendCsv(
    res,
    "inventory",
    [
      ["SKU", (r) => r.sku],
      ["Member", (r) => r.cardVariant.member?.name],
      ["Unit", (r) => r.cardVariant.unit?.name],
      ["Era", (r) => r.cardVariant.era.name],
      ["Type", (r) => r.cardVariant.cardType],
      ["Card", (r) => r.cardVariant.name],
      ["Status", (r) => r.status],
      ["Condition", (r) => r.condition],
      ["Purchase price", (r) => r.purchasePrice],
      ["Acquisition cost", (r) => r.allocatedAcquisitionCost],
      ["HPP", (r) => r.hpp],
      ["Listing price", (r) => r.listingPrice],
      ["Received", (r) => r.receivedDate],
      ["Age (days)", (r) => r.ageDays],
    ],
    await service.exportItems(v.inventoryQuery.parse(req.query)),
  ),
);
router.get("/", async (req, res) =>
  res.json(await service.listItems(v.inventoryQuery.parse(req.query))),
);
router.get("/:id", async (req, res) => send(res, await service.getItem(req.params.id)));
router.patch("/:id", validateBody(v.updateSchema), async (req, res) =>
  send(res, await service.updateItem(userId(req), req.params.id, req.body)),
);
router.post("/:id/inspect", validateBody(v.inspectSchema), async (req, res) =>
  send(res, await service.inspect(userId(req), req.params.id, req.body)),
);
router.post("/:id/status", validateBody(v.statusSchema), async (req, res) =>
  send(res, await service.setStatus(userId(req), req.params.id, req.body)),
);
router.use(
  "/:id/images/:side",
  imageRoutes({
    model: "inventoryItem",
    field: ({ side }) => ({ front: "frontImagePath", back: "backImagePath" })[side],
  }),
);
export default router;
