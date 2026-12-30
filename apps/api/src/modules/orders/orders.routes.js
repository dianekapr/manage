import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { sendCsv } from "../../utils/csv.js";
import * as service from "./orders.service.js";
import * as v from "./orders.validation.js";

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ data });
const userId = (req) => req.session.userId;

router.get("/export.csv", async (req, res) =>
  sendCsv(
    res,
    "orders",
    [
      ["Order", (r) => r.orderNumber],
      ["Date", (r) => r.orderDate],
      ["Channel", (r) => r.channel],
      ["Buyer", (r) => r.buyerReference],
      ["SKU", (r) => r.inventoryItem.sku],
      ["Card", (r) => r.inventoryItem.cardVariant.name],
      ["Status", (r) => r.status],
      ["Selling price", (r) => r.sellingPrice],
      ["Discount", (r) => r.discount],
      ["Marketplace fee", (r) => r.marketplaceFee],
      ["Payment fee", (r) => r.paymentFee],
      ["Packaging", (r) => r.packagingCost],
      ["Shipping subsidy", (r) => r.shippingSubsidy],
      ["Other cost", (r) => r.otherSellingCost],
      ["HPP at sale", (r) => r.hppAtSale],
      ["Revenue", (r) => r.revenue],
      ["Net profit", (r) => r.netProfit],
      ["ROI %", (r) => r.roi],
      ["Completed", (r) => r.completedAt],
      ["Refunded", (r) => r.refundedAt],
      ["Refund loss", (r) => r.refundLoss],
      ["Payout", (r) => r.payoutStatus],
    ],
    await service.exportOrders(v.orderQuery.parse(req.query)),
  ),
);
router.post("/preview", validateBody(v.previewSchema), async (req, res) =>
  send(res, await service.preview(req.body)),
);
router.get("/", async (req, res) => res.json(await service.listOrders(v.orderQuery.parse(req.query))));
router.post("/", validateBody(v.createSchema), async (req, res) =>
  send(res, await service.createOrder(userId(req), req.body), 201),
);
router.get("/:id", async (req, res) => send(res, await service.getOrder(req.params.id)));
router.put("/:id", validateBody(v.updateSchema), async (req, res) =>
  send(res, await service.updateOrder(userId(req), req.params.id, req.body)),
);
for (const action of ["confirm", "ship", "cancel"]) {
  router.post(`/:id/${action}`, async (req, res) =>
    send(res, await service[action](userId(req), req.params.id)),
  );
}
router.post("/:id/complete", validateBody(v.completeSchema), async (req, res) =>
  send(res, await service.complete(userId(req), req.params.id, req.body)),
);
router.post("/:id/refund", validateBody(v.refundSchema), async (req, res) =>
  send(res, await service.refund(userId(req), req.params.id, req.body)),
);
router.patch("/:id/payout", validateBody(v.payoutSchema), async (req, res) =>
  send(res, await service.setPayout(userId(req), req.params.id, req.body)),
);
export default router;
