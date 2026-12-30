import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { sendCsv } from "../../utils/csv.js";
import * as service from "./finance.service.js";
import * as v from "./finance.validation.js";

const router = Router();
const send = (res, data, status = 200) => res.status(status).json({ data });
const userId = (req) => req.session.userId;

router.get("/summary", async (req, res) => send(res, await service.getSummary(v.periodQuery.parse(req.query))));
router.get("/expenses/export.csv", async (req, res) =>
  sendCsv(
    res,
    "expenses",
    [
      ["Date", (r) => r.expenseDate],
      ["Description", (r) => r.description],
      ["Category", (r) => r.category],
      ["Amount", (r) => r.amount],
      ["Covered by per-order costs", (r) => (r.coveredByOrderCosts ? "Yes" : "No")],
      ["Voided", (r) => r.voidedAt],
      ["Notes", (r) => r.notes],
    ],
    await service.exportExpenses(v.expenseQuery.parse(req.query)),
  ),
);
router.get("/expenses", async (req, res) => res.json(await service.listExpenses(v.expenseQuery.parse(req.query))));
router.post("/expenses", validateBody(v.expenseSchema), async (req, res) =>
  send(res, await service.createExpense(userId(req), req.body), 201),
);
router.put("/expenses/:id", validateBody(v.expenseSchema), async (req, res) =>
  send(res, await service.updateExpense(userId(req), req.params.id, req.body)),
);
router.post("/expenses/:id/void", async (req, res) =>
  send(res, await service.voidExpense(userId(req), req.params.id)),
);
export default router;
