"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable, EmptyState, ErrorText, Field, FilterBar, LinkButton, Money, PageHeader, Pagination } from "@/components/ui";
import { formatDate, label } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";

const STATUSES = ["DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CANCELLED"];

export default function PurchasesPage() {
  const [filter, setFilter] = useState({ search: "", status: "", sort: "-date", page: 1 });
  const { data, meta, error } = useApi(`/purchases${query(filter)}`);
  const set = (name) => (e) => setFilter({ ...filter, [name]: e.target.value, page: 1 });

  return (
    <>
      <PageHeader title="Purchases">
        <a className="rounded-md border border-line bg-paper px-3 py-2 text-sm" href="/api/purchases/export.csv">Export CSV</a>
        <LinkButton href="/purchases/new">New purchase</LinkButton>
      </PageHeader>
      <FilterBar>
        <Field label="Search number or seller" value={filter.search} onChange={set("search")} />
        <Field as="select" label="Status" placeholder="All" options={STATUSES.map((s) => [s, label(s)])} value={filter.status} onChange={set("status")} />
        <Field as="select" label="Sort" options={[["-date", "Newest"], ["date", "Oldest"], ["seller", "Seller"]]} value={filter.sort} onChange={set("sort")} />
      </FilterBar>
      <ErrorText>{error}</ErrorText>
      <DataTable
        rows={data}
        empty={<EmptyState title="No purchases">Record what you buy to get each card&apos;s true cost.</EmptyState>}
        columns={[
          { header: "Number", cell: (p) => <Link className="font-medium underline" href={`/purchases/${p.id}`}>{p.purchaseNumber}</Link> },
          { header: "Seller", cell: (p) => p.sellerName },
          { header: "Date", cell: (p) => formatDate(p.purchaseDate) },
          { header: "Cards", align: "right", cell: (p) => p.totals.items },
          { header: "Total cost", align: "right", cell: (p) => <Money value={p.totals.totalCost} /> },
          { header: "Status", cell: (p) => <Badge value={p.status} /> },
        ]}
      />
      <Pagination meta={meta} onPage={(page) => setFilter({ ...filter, page })} />
    </>
  );
}
