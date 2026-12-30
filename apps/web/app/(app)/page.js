"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable, ErrorText, Field, Money, PageHeader, Section, StatCard } from "@/components/ui";
import { cardTitle, formatDate, formatIDR } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";

export default function DashboardPage() {
  const [range, setRange] = useState({ from: "", to: "" });
  const { data, error } = useApi(`/dashboard${query(range)}`);
  const count = (status) => data?.counts[status] ?? 0;

  return (
    <>
      <PageHeader title="Dashboard" />
      <ErrorText>{error}</ErrorText>
      {data && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard title="Cards in stock" value={data.inventoryQuantity} hint="Everything not sold or written off" />
            <StatCard title="Inventory value (HPP)" value={formatIDR(data.inventoryValue)} hint="At cost, not market price or cash" />
            <StatCard title="Purchase spending" value={formatIDR(data.purchaseSpending)} hint={range.from || range.to ? "In the chosen dates" : "All time"} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard title="Awaiting delivery" value={data.awaitingDelivery} />
            <StatCard title="To inspect" value={count("INCOMING")} />
            <StatCard title="Available" value={count("AVAILABLE")} />
            <StatCard title="Reserved" value={count("RESERVED")} />
            <StatCard title="Sold" value={count("SOLD")} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Sales revenue" value={formatIDR(data.sales.revenue)} hint="Completed orders" />
            <StatCard title="Profit on orders" value={formatIDR(data.sales.orderNetProfit)} />
            <StatCard title="Business profit" value={formatIDR(data.sales.businessProfit)} hint="After expenses and losses" />
            <StatCard title="Pending orders" value={data.sales.pendingOrders} />
          </div>

          <Section title="Period for spending and sales">
            <div className="grid gap-3 sm:grid-cols-2 lg:w-1/2">
              <Field label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
              <Field label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            </div>
          </Section>

          <Section title="Inventory aging">
            <DataTable
              rows={data.aging.map((a) => ({ ...a, id: a.label }))}
              columns={[
                { header: "Age", cell: (r) => r.label },
                { header: "Cards", align: "right", cell: (r) => r.count },
                { header: "HPP", align: "right", cell: (r) => <Money value={r.value} /> },
              ]}
            />
          </Section>

          <Section title="Oldest unsold cards">
            <DataTable
              rows={data.oldestStock}
              columns={[
                { header: "SKU", cell: (r) => <Link className="underline" href={`/inventory/${r.id}`}>{r.sku}</Link> },
                { header: "Card", cell: (r) => cardTitle(r.cardVariant) },
                { header: "Age", align: "right", cell: (r) => `${r.ageDays} d` },
                { header: "HPP", align: "right", cell: (r) => <Money value={r.hpp} /> },
              ]}
            />
          </Section>

          <Section title="Recent orders">
            <DataTable
              rows={data.recentOrders}
              columns={[
                { header: "Number", cell: (r) => <Link className="underline" href={`/orders/${r.id}`}>{r.orderNumber}</Link> },
                { header: "Card", cell: (r) => r.inventoryItem.sku },
                { header: "Price", align: "right", cell: (r) => <Money value={r.sellingPrice} /> },
                { header: "Status", cell: (r) => <Badge value={r.status} /> },
              ]}
            />
          </Section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Recent sourcing">
              <DataTable
                rows={data.recentCandidates}
                columns={[
                  { header: "Card", cell: (r) => <Link className="underline" href={`/sourcing/${r.id}`}>{cardTitle(r.cardVariant)}</Link> },
                  { header: "Price", align: "right", cell: (r) => <Money value={r.sellerPrice} /> },
                  { header: "Result", cell: (r) => <Badge value={r.overrideRecommendation ?? r.recommendation} /> },
                ]}
              />
            </Section>
            <Section title="Recent purchases">
              <DataTable
                rows={data.recentPurchases}
                columns={[
                  { header: "Number", cell: (r) => <Link className="underline" href={`/purchases/${r.id}`}>{r.purchaseNumber}</Link> },
                  { header: "Seller", cell: (r) => r.sellerName },
                  { header: "Date", cell: (r) => formatDate(r.purchaseDate) },
                  { header: "Status", cell: (r) => <Badge value={r.status} /> },
                ]}
              />
            </Section>
          </div>
        </div>
      )}
    </>
  );
}
