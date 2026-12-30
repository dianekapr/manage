"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { OrderForm } from "@/components/order-form";
import { Badge, Button, ConfirmButton, ErrorText, Field, Money, PageHeader, Section } from "@/components/ui";
import { cardTitle, dateInput, formatDate, label, todayInput } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";

const PAYOUTS = ["PENDING", "PAID", "ON_HOLD"];

function Payout({ order, onDone }) {
  const [payoutStatus, setStatus] = useState(order.payoutStatus);
  const [notes, setNotes] = useState(order.notes ?? "");
  const action = useAction();
  return (
    <Section title="Payout and notes">
      <div className="flex flex-wrap items-end gap-3">
        <Field as="select" label="Payout status" options={PAYOUTS.map((p) => [p, label(p)])} value={payoutStatus} onChange={(e) => setStatus(e.target.value)} />
        <Field label="Order notes" className="min-w-60 flex-1" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <Button disabled={action.busy} onClick={() => action.run("PATCH", `/orders/${order.id}/payout`, { payoutStatus, notes }, onDone)}>Save payout</Button>
      </div>
      <ErrorText>{action.error}</ErrorText>
    </Section>
  );
}

export default function OrderPage() {
  const { id } = useParams();
  const { data: order, error, reload } = useApi(`/orders/${id}`);
  const [completedDate, setCompletedDate] = useState(todayInput);
  const [refundDate, setRefundDate] = useState(todayInput);
  const [refundLoss, setRefundLoss] = useState("");
  const action = useAction();
  if (!order) return <ErrorText>{error}</ErrorText>;

  const { status, inventoryItem: item } = order;
  const open = ["PENDING", "CONFIRMED", "SHIPPED"].includes(status);
  const post = (path, body = {}) => action.run("POST", `/orders/${id}/${path}`, body, reload);
  const result = order.expected ?? { revenue: order.revenue, netProfit: order.netProfit, roi: order.roi };
  const facts = [
    ["Card", <Link key="i" className="underline" href={`/inventory/${item.id}`}>{item.sku} · {cardTitle(item.cardVariant)}</Link>],
    ["Channel", label(order.channel)],
    ["Buyer", order.buyerReference ?? "—"],
    ["Order date", formatDate(order.orderDate)],
    ["Selling price", <Money key="p" value={order.sellingPrice} />],
    ["Discount", <Money key="d" value={order.discount} />],
    ["Marketplace fee", <Money key="m" value={order.marketplaceFee} />],
    ["Payment fee", <Money key="f" value={order.paymentFee} />],
    ["Packaging", <Money key="k" value={order.packagingCost} />],
    ["Shipping you pay", <Money key="s" value={order.shippingSubsidy} />],
    ["Other cost", <Money key="o" value={order.otherSellingCost} />],
    ["HPP", <Money key="h" value={order.hppAtSale ?? item.hpp} />],
    [open ? "Expected revenue" : "Revenue", <Money key="r" value={result.revenue} />],
    [open ? "Expected profit" : "Net profit", <Money key="n" value={result.netProfit} className="font-bold" />],
    ["ROI", result.roi === null ? "—" : `${result.roi}%`],
    ...(order.completedAt ? [["Completed", formatDate(order.completedAt)]] : []),
    ...(order.refundedAt ? [["Refunded", formatDate(order.refundedAt)], ["Refund loss", <Money key="l" value={order.refundLoss} />]] : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={order.orderNumber}>
        <Badge value={status} />
        {status === "PENDING" && <Button disabled={action.busy} onClick={() => post("confirm")}>Confirm order</Button>}
        {status === "CONFIRMED" && <Button variant="secondary" disabled={action.busy} onClick={() => post("ship")}>Mark as shipped</Button>}
        {open && (
          <ConfirmButton title="Cancel this order?" message="The card goes back to available stock." onConfirm={() => post("cancel")}>
            Cancel order
          </ConfirmButton>
        )}
      </PageHeader>
      <ErrorText>{action.error}</ErrorText>
      <Section>
        <dl className="grid gap-3 sm:grid-cols-3">
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt className="text-xs text-muted">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {(status === "CONFIRMED" || status === "SHIPPED") && (
        <Section title="Complete the sale">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Completed on" type="date" min={dateInput(order.orderDate)} max={todayInput()} value={completedDate} onChange={(e) => setCompletedDate(e.target.value)} />
            <ConfirmButton variant="primary" title="Complete this order?" message="The profit figures are recorded and can no longer be edited." onConfirm={() => post("complete", { completedDate })}>
              Complete order
            </ConfirmButton>
          </div>
        </Section>
      )}

      {status === "COMPLETED" && (
        <Section title="Refund">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Refunded on" type="date" min={dateInput(order.completedAt)} max={todayInput()} value={refundDate} onChange={(e) => setRefundDate(e.target.value)} />
            <Field label="Costs you did not get back (Rp)" inputMode="numeric" value={refundLoss} onChange={(e) => setRefundLoss(e.target.value)} />
            <ConfirmButton title="Refund the whole order?" message="The sale leaves revenue and profit, and the card returns for inspection. This cannot be undone." onConfirm={() => post("refund", { refundDate, refundLoss })}>
              Refund order
            </ConfirmButton>
          </div>
        </Section>
      )}

      {open && <OrderForm key={order.updatedAt} order={order} onSaved={reload} />}
      {(status === "COMPLETED" || status === "REFUNDED") && <Payout key={order.updatedAt} order={order} onDone={reload} />}
    </div>
  );
}
