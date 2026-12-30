"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable, EmptyState, ErrorText, Field, FilterBar, LinkButton, Money, PageHeader, Pagination } from "@/components/ui";
import { CHANNELS, formatDate, label } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";

const STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "COMPLETED", "CANCELLED", "REFUNDED"];
const PAYOUTS = ["PENDING", "PAID", "ON_HOLD"];
const options = (values) => values.map((v) => [v, label(v)]);

export default function OrdersPage() {
  const [filter, setFilter] = useState({ search: "", status: "", channel: "", payoutStatus: "", sort: "-date", page: 1 });
  const { data, meta, error } = useApi(`/orders${query(filter)}`);
  const set = (name) => (e) => setFilter({ ...filter, [name]: e.target.value, page: 1 });

  return (
    <>
      <PageHeader title="Sales & Orders">
        <a className="rounded-md border border-line bg-paper px-3 py-2 text-sm" href={`/api/orders/export.csv${query({ ...filter, page: "", sort: "" })}`}>Export CSV</a>
        <LinkButton href="/orders/new">New order</LinkButton>
      </PageHeader>
      <FilterBar>
        <Field label="Search order, buyer, SKU" value={filter.search} onChange={set("search")} />
        <Field as="select" label="Status" placeholder="All" options={options(STATUSES)} value={filter.status} onChange={set("status")} />
        <Field as="select" label="Channel" placeholder="All" options={options(CHANNELS)} value={filter.channel} onChange={set("channel")} />
        <Field as="select" label="Payout" placeholder="All" options={options(PAYOUTS)} value={filter.payoutStatus} onChange={set("payoutStatus")} />
        <Field as="select" label="Sort" options={[["-date", "Newest"], ["date", "Oldest"], ["-price", "Highest price"]]} value={filter.sort} onChange={set("sort")} />
      </FilterBar>
      <ErrorText>{error}</ErrorText>
      <DataTable
        rows={data}
        empty={<EmptyState title="No orders">Create an order from any available card.</EmptyState>}
        columns={[
          { header: "Number", cell: (o) => <Link className="font-medium underline" href={`/orders/${o.id}`}>{o.orderNumber}</Link> },
          { header: "Date", cell: (o) => formatDate(o.orderDate) },
          { header: "Card", cell: (o) => o.inventoryItem.sku },
          { header: "Channel", cell: (o) => label(o.channel) },
          { header: "Price", align: "right", cell: (o) => <Money value={o.sellingPrice} /> },
          { header: "Profit", align: "right", cell: (o) => <Money value={o.netProfit ?? o.expected?.netProfit} className={o.expected ? "text-muted" : ""} /> },
          { header: "Status", cell: (o) => <Badge value={o.status} /> },
          { header: "Payout", cell: (o) => (o.status === "CANCELLED" ? "—" : <Badge value={o.payoutStatus} />) },
        ]}
      />
      <Pagination meta={meta} onPage={(page) => setFilter({ ...filter, page })} />
    </>
  );
}
