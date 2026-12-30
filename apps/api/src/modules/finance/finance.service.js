import { db } from "../../services/db.js";
import { average, businessProfit, money, sum } from "../../services/finance-calculator.js";
import { audit, conflict, found } from "../../services/records.js";
import { today } from "../../utils/date.js";
import { contains, orderBy, paginate } from "../../utils/list.js";

const between = (from, to) => ({ gte: from ?? undefined, lte: to ?? undefined, not: null });
const monthOf = (date) => date.toISOString().slice(0, 7);

/**
 * Profit for a period. Sales count by completion date, refund losses by refund
 * date, expenses by expense date and write-offs by write-off date.
 * A refunded order is no longer COMPLETED, so it leaves revenue and profit.
 */
export async function getSummary({ from, to }) {
  const [sales, refunds, expenses, writeOffs, pending, unpaid] = await Promise.all([
    db.order.findMany({
      where: { status: "COMPLETED", completedAt: between(from, to) },
      select: { completedAt: true, revenue: true, netProfit: true },
    }),
    db.order.findMany({
      where: { status: "REFUNDED", refundedAt: between(from, to) },
      select: { refundedAt: true, refundLoss: true },
    }),
    db.expense.findMany({
      where: { voidedAt: null, expenseDate: { gte: from ?? undefined, lte: to ?? undefined } },
      select: { expenseDate: true, amount: true, coveredByOrderCosts: true },
    }),
    db.inventoryItem.findMany({
      where: { status: "CANCELLED", writtenOffAt: between(from, to) },
      select: { writtenOffAt: true, hpp: true },
    }),
    db.order.count({ where: { status: { in: ["PENDING", "CONFIRMED", "SHIPPED"] } } }),
    db.order.aggregate({
      where: { status: "COMPLETED", payoutStatus: { not: "PAID" } },
      _count: true,
      _sum: { revenue: true },
    }),
  ]);

  const months = new Map();
  const month = (date) => {
    const key = monthOf(date);
    if (!months.has(key)) months.set(key, { sales: [], refunds: [], expenses: [], writeOffs: [] });
    return months.get(key);
  };
  sales.forEach((r) => month(r.completedAt).sales.push(r));
  refunds.forEach((r) => month(r.refundedAt).refunds.push(r));
  expenses.forEach((r) => month(r.expenseDate).expenses.push(r));
  writeOffs.forEach((r) => month(r.writtenOffAt).writeOffs.push(r));

  const totals = (rows) => {
    const figures = {
      completedOrders: rows.sales.length,
      revenue: sum(rows.sales.map((r) => r.revenue)),
      orderNetProfit: sum(rows.sales.map((r) => r.netProfit)),
      expenses: sum(rows.expenses.filter((e) => !e.coveredByOrderCosts).map((e) => e.amount)),
      coveredExpenses: sum(rows.expenses.filter((e) => e.coveredByOrderCosts).map((e) => e.amount)),
      refundLosses: sum(rows.refunds.map((r) => r.refundLoss)),
      writeOffs: sum(rows.writeOffs.map((r) => r.hpp)),
    };
    return { ...figures, businessProfit: businessProfit(figures) };
  };

  const all = totals({ sales, refunds, expenses, writeOffs });
  return {
    ...all,
    averageSellingPrice: average(all.revenue, all.completedOrders),
    pendingOrders: pending,
    unpaidOrders: unpaid._count,
    unpaidRevenue: money(unpaid._sum.revenue),
    months: [...months.keys()]
      .sort()
      .reverse()
      .map((key) => ({ month: key, ...totals(months.get(key)) })),
  };
}

const expenseFilters = ({ search, category, from, to }) => ({
  category,
  expenseDate: { gte: from ?? undefined, lte: to ?? undefined },
  ...(search && { description: contains(search) }),
});

export const listExpenses = ({ page, pageSize, sort, ...query }) =>
  paginate(db.expense, { page, pageSize }, {
    where: expenseFilters(query),
    orderBy: orderBy(sort, { date: (d) => ({ expenseDate: d }), amount: (d) => ({ amount: d }) }, "-date"),
  });

export const exportExpenses = (query) =>
  db.expense.findMany({ where: expenseFilters(query), orderBy: { expenseDate: "desc" } });

function checkDate(data) {
  if (data.expenseDate > today()) throw conflict("The expense date cannot be in the future");
}

export async function createExpense(userId, data) {
  checkDate(data);
  return db.$transaction(async (tx) => {
    const expense = await tx.expense.create({ data });
    await audit(tx, userId, "CREATE", "Expense", expense.id, null, data);
    return expense;
  });
}

/** Voided expenses stay in the list but no longer count. */
async function changeExpense(userId, id, action, data) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Expense" WHERE "id" = ${id} FOR UPDATE`;
    const before = found(await tx.expense.findUnique({ where: { id } }), "Expense");
    if (before.voidedAt) throw conflict("This expense has been voided");
    const expense = await tx.expense.update({ where: { id }, data });
    await audit(tx, userId, action, "Expense", id, before, data);
    return expense;
  });
}

export async function updateExpense(userId, id, data) {
  checkDate(data);
  return changeExpense(userId, id, "UPDATE", data);
}

export const voidExpense = (userId, id) => changeExpense(userId, id, "VOID", { voidedAt: new Date() });
