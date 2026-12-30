import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { sendCsv } from "../../utils/csv.js";
import * as service from "./sourcing.service.js";
import * as v from "./sourcing.validation.js";

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ data });
const userId = (req) => req.session.userId;

router.post("/preview", validateBody(v.previewSchema), async (req, res) =>
  send(res, await service.preview(req.body)),
);
router.get("/export.csv", async (req, res) =>
  sendCsv(
    res,
    "sourcing",
    [
      ["Research date", (r) => r.researchDate],
      ["Member", (r) => r.cardVariant.member?.name],
      ["Era", (r) => r.cardVariant.era.name],
      ["Card", (r) => r.cardVariant.name],
      ["Seller", (r) => r.sellerName],
      ["Seller price", (r) => r.sellerPrice],
      ["Mean", (r) => r.meanMarketPrice],
      ["Median", (r) => r.medianMarketPrice],
      ["Wished by", (r) => r.wishedByCount],
      ["Est. HPP", (r) => r.estimatedHpp],
      ["Est. selling price", (r) => r.estimatedSellingPrice],
      ["Est. net profit", (r) => r.estimatedNetProfit],
      ["Est. ROI %", (r) => r.estimatedRoi],
      ["Recommendation", (r) => r.recommendation],
      ["Override", (r) => r.overrideRecommendation],
      ["Override reason", (r) => r.overrideReason],
      ["Purchase", (r) => r.purchaseItems[0]?.purchase.purchaseNumber],
    ],
    await service.exportCandidates(),
  ),
);
router.get("/", async (req, res) =>
  res.json(await service.listCandidates(v.candidateQuery.parse(req.query))),
);
router.post("/", validateBody(v.candidateSchema), async (req, res) =>
  send(res, await service.createCandidate(userId(req), req.body), 201),
);
router.get("/:id", async (req, res) => send(res, await service.getCandidate(req.params.id)));
router.put("/:id", validateBody(v.candidateSchema), async (req, res) =>
  send(res, await service.updateCandidate(userId(req), req.params.id, req.body)),
);
router.post("/:id/override", validateBody(v.overrideSchema), async (req, res) =>
  send(res, await service.setOverride(userId(req), req.params.id, req.body)),
);
router.delete("/:id/override", async (req, res) =>
  send(res, await service.setOverride(userId(req), req.params.id, null)),
);
export default router;
