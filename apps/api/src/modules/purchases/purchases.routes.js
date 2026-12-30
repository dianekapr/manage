import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { sendCsv } from "../../utils/csv.js";
import * as service from "./purchases.service.js";
import * as v from "./purchases.validation.js";

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ data });
const userId = (req) => req.session.userId;

router.get("/export.csv", async (req, res) =>
  sendCsv(
    res,
    "purchases",
    [
      ["Purchase", (r) => r.purchase.purchaseNumber],
      ["Date", (r) => r.purchase.purchaseDate],
      ["Seller", (r) => r.purchase.sellerName],
      ["Status", (r) => r.purchase.status],
      ["Line", (r) => r.lineNumber],
      ["Member", (r) => r.cardVariant.member?.name],
      ["Era", (r) => r.cardVariant.era.name],
      ["Card", (r) => r.cardVariant.name],
      ["Price", (r) => r.purchasePrice],
      ["Direct cost", (r) => r.directAcquisitionCost],
      ["Shared cost", (r) => r.allocatedSharedCost],
      ["HPP", (r) => r.finalHpp],
      ["Received", (r) => r.receivedDate],
      ["Cancelled", (r) => r.cancelledAt],
      ["SKU", (r) => r.inventoryItem?.sku],
    ],
    await service.exportLines(),
  ),
);
router.get("/", async (req, res) =>
  res.json(await service.listPurchases(v.purchaseQuery.parse(req.query))),
);
router.post("/", validateBody(v.purchaseSchema), async (req, res) =>
  send(res, await service.createPurchase(userId(req), req.body), 201),
);
router.get("/:id", async (req, res) => send(res, await service.getPurchase(req.params.id)));
router.put("/:id", validateBody(v.purchaseSchema), async (req, res) =>
  send(res, await service.updatePurchase(userId(req), req.params.id, req.body)),
);
router.post("/:id/order", async (req, res) =>
  send(res, await service.markOrdered(userId(req), req.params.id)),
);
router.post("/:id/cancel", async (req, res) =>
  send(res, await service.cancelPurchase(userId(req), req.params.id)),
);
router.post("/:id/receive", validateBody(v.receiveSchema), async (req, res) =>
  send(res, await service.receiveItems(userId(req), req.params.id, req.body)),
);
router.post("/:id/items/:itemId/cancel", validateBody(v.cancelItemSchema), async (req, res) =>
  send(res, await service.cancelItem(userId(req), req.params.id, req.params.itemId, req.body)),
);
export default router;
