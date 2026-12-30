"use client";

import { useState } from "react";
import { Badge, Button, ConfirmButton, DataTable, EmptyState, ErrorText, Field, Money, PageHeader, Pagination, Section, StatCard } from "@/components/ui";
import { dateInput, EXPENSE_CATEGORIES, formatDate, formatIDR, label, todayInput } from "@/lib/format";
import { query, useAction, useApi } from "@/lib/use-api";

const categories = EXPENSE_CATEGORIES.map((c) => [c, label(c)]);
const coveredByDefault = (category) => ["PACKAGING", "SHIPPING_SUPPLIES"].includes(category);

function ExpenseForm({ expense, onSaved, onCancel }) {
  const blank = { description: "", amount: "", category: "OPERATIONAL", expenseDate: todayInput(), coveredByOrderCosts: false, notes: "" };
  const [values, setValues] = useState(() =>
    expense
      ? { ...expense, amount: String(expense.amount), expenseDate: dateInput(expense.expenseDate), notes: expense.notes ?? "" }
      : blank,
  );
  const action = useAction();
  const bind = (name) => ({ value: values[name], onChange: (e) => setValues({ ...values, [name]: e.target.value }) });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        action.run(expense ? "PUT" : "POST", expense ? `/finance/expenses/${expense.id}` : "/finance/expenses", values, () => {
          if (!expense) setValues(blank);
          onSaved();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Description" required {...bind("description")} />
        <Field label="Amount (Rp)" inputMode="numeric" required {...bind("amount")} />
        <Field as="select" label="Category" options={categories} value={values.category} onChange={(e) => setValues({ ...values, category: e.target.value, coveredByOrderCosts: coveredByDefault(e.target.value) })} />
        <Field label="Date" type="date" max={todayInput()} required {...bind("expenseDate")} />
        <Field label="Notes" className="sm:col-span-2" {...bind("notes")} />
      </div>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={values.coveredByOrderCosts} onChange={(e) => setValues({ ...values, coveredByOrderCosts: e.target.checked })} />
        <span>Already counted in each order&apos;s costs (bulk supplies). It is recorded as money spent but not taken from profit again.</span>
      </label>
      <ErrorText>{action.error}</ErrorText>
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={action.busy}>{expense ? "Save expense" : "Add expense"}</Button>
        {expense && <Button variant="secondary" onClick={onCancel}>Stop editing</Button>}
      </div>
    </form>
  );
}

export default function FinancePage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const summary = useApi(`/finance/summary${query(range)}`);
  const expenses = useApi(`/finance/expenses${query({ ...range, page })}`);
  const action = useAction();
  const data = summary.data;
  const reload = () => {
    setEditing(null);
    summary.reload();
    expenses.reload();
  };
  const bind = (name) => ({
    value: range[name],
    onChange: (e) => {
      setPage(1);
      setRange({ ...range, [name]: e.target.value });
    },
  });
  const money = (header, key) => ({ header, align: "right", cell: (r) => <Money value={r[key]} /> });

  return (
    <div className="space-y-4">
      <PageHeader title="Finance">
        <a className="rounded-md border border-line bg-paper px-3 py-2 text-sm" href={`/api/finance/expenses/export.csv${query(range)}`}>Export expenses CSV</a>
      </PageHeader>
      <Section title="Period">
        <div className="grid gap-3 sm:grid-cols-2 lg:w-1/2">
          <Field label="From" type="date" {...bind("from")} />
          <Field label="To" type="date" {...bind("to")} />
        </div>
      </Section>
      <ErrorText>{summary.error ?? expenses.error ?? action.error}</ErrorText>

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Revenue" value={formatIDR(data.revenue)} hint={`Completed orders: ${data.completedOrders}`} />
            <StatCard title="Profit on orders" value={formatIDR(data.orderNetProfit)} />
            <StatCard title="Business profit" value={formatIDR(data.businessProfit)} hint="Orders − expenses − refund losses − write-offs" />
            <StatCard title="Average selling price" value={formatIDR(data.averageSellingPrice)} />
            <StatCard title="Operating expenses" value={formatIDR(data.expenses)} />
            <StatCard title="Bulk supplies bought" value={formatIDR(data.coveredExpenses)} hint="Not taken from profit again" />
            <StatCard title="Refund losses" value={formatIDR(data.refundLosses)} />
            <StatCard title="Written-off cards (HPP)" value={formatIDR(data.writeOffs)} />
          </div>
          <p className="text-sm text-muted">
            Now: {data.pendingOrders} pending orders. {data.unpaidOrders} completed orders ({formatIDR(data.unpaidRevenue)} revenue) not marked as paid out.
          </p>
          <Section title="By month">
            <DataTable
              rows={data.months.map((m) => ({ ...m, id: m.month }))}
              empty={<EmptyState title="No activity in this period" />}
              columns={[
                { header: "Month", cell: (r) => r.month },
                money("Revenue", "revenue"),
                money("Order profit", "orderNetProfit"),
                money("Expenses", "expenses"),
                money("Refund losses", "refundLosses"),
                money("Write-offs", "writeOffs"),
                money("Business profit", "businessProfit"),
              ]}
            />
          </Section>
        </>
      )}

      <Section title={editing ? "Edit expense" : "Add an expense"}>
        <ExpenseForm key={editing?.id ?? "new"} expense={editing} onSaved={reload} onCancel={() => setEditing(null)} />
      </Section>
      <Section title="Expenses">
        <DataTable
          rows={expenses.data}
          empty={<EmptyState title="No expenses">Record costs that do not belong to one order or one purchase.</EmptyState>}
          columns={[
            { header: "Date", cell: (e) => formatDate(e.expenseDate) },
            { header: "Description", cell: (e) => <span className={e.voidedAt ? "line-through" : ""}>{e.description}</span> },
            { header: "Category", cell: (e) => label(e.category) },
            { header: "Amount", align: "right", cell: (e) => <Money value={e.amount} /> },
            { header: "Profit", cell: (e) => (e.voidedAt ? <Badge value="CANCELLED">Voided</Badge> : e.coveredByOrderCosts ? "Not deducted" : "Deducted") },
            {
              header: "Actions",
              cell: (e) =>
                e.voidedAt ? null : (
                  <div className="flex gap-2">
                    <Button variant="secondary" aria-label={`Edit ${e.description}`} onClick={() => setEditing(e)}>Edit</Button>
                    <ConfirmButton title="Void this expense?" message="It stays in the list but no longer counts." onConfirm={() => action.run("POST", `/finance/expenses/${e.id}/void`, {}, reload)}>
                      Void
                    </ConfirmButton>
                  </div>
                ),
            },
          ]}
        />
        <Pagination meta={expenses.meta} onPage={setPage} />
      </Section>
    </div>
  );
}
