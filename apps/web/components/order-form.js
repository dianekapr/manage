"use client";

import { useState } from "react";
import { CHANNELS, cardTitle, dateInput, formatIDR, label, todayInput } from "@/lib/format";
import { query, useAction, useApi } from "@/lib/use-api";
import { Button, ErrorText, Field, Money, Section } from "./ui";

const COSTS = [
  ["marketplaceFee", "Marketplace fee (Rp)"],
  ["paymentFee", "Payment fee (Rp)"],
  ["packagingCost", "Packaging cost (Rp)"],
  ["shippingSubsidy", "Shipping you pay (Rp)"],
  ["otherSellingCost", "Other selling cost (Rp)"],
];
const AMOUNTS = ["sellingPrice", "discount", ...COSTS.map(([name]) => name)];

function ItemPicker({ value, initial, onChange }) {
  const [search, setSearch] = useState("");
  const { data } = useApi(`/inventory${query({ status: "AVAILABLE", search, pageSize: 50 })}`);
  const items = [...(data ?? [])];
  if (initial && !items.some((i) => i.id === initial.id)) items.unshift(initial);
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
      <Field label="Search available cards" placeholder="SKU, member, era" value={search} onChange={(e) => setSearch(e.target.value)} />
      <Field
        as="select"
        label="Card to sell"
        placeholder={items.length ? "Choose a card" : "No available cards"}
        options={items.map((i) => [i.id, `${i.sku} · ${cardTitle(i.cardVariant)}`])}
        value={value}
        onChange={(e) => onChange(items.find((i) => i.id === e.target.value))}
      />
    </div>
  );
}

/** Creates an order, or edits an open one when `order` is given. */
export function OrderForm({ order, initialItem, onSaved }) {
  const [item, setItem] = useState(order?.inventoryItem ?? initialItem ?? null);
  const [values, setValues] = useState(() => ({
    channel: order?.channel ?? "SHOPEE",
    orderDate: order ? dateInput(order.orderDate) : todayInput(),
    buyerReference: order?.buyerReference ?? "",
    notes: order?.notes ?? "",
    ...Object.fromEntries(
      AMOUNTS.map((name) => [name, order ? String(order[name]) : name === "sellingPrice" ? String(initialItem?.listingPrice ?? "") : ""]),
    ),
  }));
  const [preview, setPreview] = useState(null);
  const calculation = useAction();
  const saving = useAction();

  const change = (next) => {
    setPreview(null);
    setValues({ ...values, ...next });
  };
  const bind = (name) => ({ value: values[name], onChange: (e) => change({ [name]: e.target.value }) });
  const request = () => ({
    inventoryItemId: item?.id ?? "",
    channel: values.channel,
    ...Object.fromEntries(AMOUNTS.map((name) => [name, values[name]])),
  });
  const calculate = () => calculation.run("POST", "/orders/preview", request(), setPreview);
  const usePreset = () =>
    calculation.run("POST", "/orders/preview", request(), ({ suggested }) =>
      change(Object.fromEntries(Object.entries(suggested).map(([k, v]) => [k, String(v)]))),
    );
  const save = (e) => {
    e.preventDefault();
    const body = { ...values, inventoryItemId: item?.id ?? "" };
    saving.run(order ? "PUT" : "POST", order ? `/orders/${order.id}` : "/orders", body, onSaved);
  };

  return (
    <form onSubmit={save} className="space-y-4">
      <Section title="Sale">
        {!order && (
          <div className="mb-3">
            <ItemPicker
              value={item?.id ?? ""}
              initial={initialItem}
              onChange={(next) => {
                setItem(next ?? null);
                change({ sellingPrice: String(next?.listingPrice ?? values.sellingPrice) });
              }}
            />
          </div>
        )}
        {item && <p className="mb-3 text-sm">{item.sku} costs you <Money value={item.hpp} className="font-semibold" /> (HPP).</p>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field as="select" label="Channel" options={CHANNELS.map((c) => [c, label(c)])} {...bind("channel")} />
          <Field label="Order date" type="date" max={todayInput()} required {...bind("orderDate")} />
          <Field label="Buyer (name or handle)" {...bind("buyerReference")} />
          <Field label="Selling price (Rp)" inputMode="numeric" required {...bind("sellingPrice")} />
          <Field label="Discount (Rp)" inputMode="numeric" {...bind("discount")} />
          <Field label="Notes" {...bind("notes")} />
        </div>
      </Section>
      <Section title="Your selling costs">
        <div className="grid gap-3 sm:grid-cols-3">
          {COSTS.map(([name, title]) => (
            <Field key={name} label={title} inputMode="numeric" {...bind(name)} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!item || calculation.busy} onClick={usePreset}>Use channel preset</Button>
          <Button variant="secondary" disabled={!item || calculation.busy} onClick={calculate}>Calculate profit</Button>
        </div>
        <ErrorText>{calculation.error}</ErrorText>
        {preview && (
          <p role="status" className="mt-3 text-sm">
            Revenue {formatIDR(preview.revenue)} · Expected profit <Money value={preview.netProfit} className="font-bold" />
            {preview.roi !== null && ` · ROI ${preview.roi}%`}
          </p>
        )}
      </Section>
      <ErrorText>{saving.error}</ErrorText>
      <Button type="submit" disabled={saving.busy || !item}>{order ? "Save changes" : "Create order"}</Button>
    </form>
  );
}
