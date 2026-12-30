"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, DataTable, EmptyState, ErrorText, Field, FilterBar, LinkButton, Money, PageHeader, Pagination } from "@/components/ui";
import { cardTitle, formatDate, label } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";

export default function SourcingPage() {
  const [filter, setFilter] = useState({ search: "", recommendation: "", sort: "-researched", page: 1 });
  const { data, meta, error } = useApi(`/sourcing${query(filter)}`);
  const set = (name) => (e) => setFilter({ ...filter, [name]: e.target.value, page: 1 });

  return (
    <>
      <PageHeader title="Sourcing Research">
        <a className="rounded-md border border-line bg-paper px-3 py-2 text-sm" href="/api/sourcing/export.csv">Export CSV</a>
        <LinkButton href="/sourcing/new">New candidate</LinkButton>
      </PageHeader>
      <FilterBar>
        <Field label="Search card or seller" value={filter.search} onChange={set("search")} />
        <Field as="select" label="Recommendation" placeholder="All" options={["BUY", "NEGOTIATE", "SKIP", "REVIEW"].map((r) => [r, label(r)])} value={filter.recommendation} onChange={set("recommendation")} />
        <Field as="select" label="Sort" options={[["-researched", "Newest research"], ["-profit", "Highest profit"], ["price", "Lowest price"]]} value={filter.sort} onChange={set("sort")} />
      </FilterBar>
      <ErrorText>{error}</ErrorText>
      <DataTable
        rows={data}
        empty={<EmptyState title="No candidates">Record a seller offer to see whether it is worth buying.</EmptyState>}
        columns={[
          { header: "Card", cell: (c) => <Link className="font-medium underline" href={`/sourcing/${c.id}`}>{cardTitle(c.cardVariant)}</Link> },
          { header: "Seller", cell: (c) => c.sellerName },
          { header: "Researched", cell: (c) => formatDate(c.researchDate) },
          { header: "Price", align: "right", cell: (c) => <Money value={c.sellerPrice} /> },
          { header: "Mean", align: "right", cell: (c) => <Money value={c.meanMarketPrice} /> },
          { header: "Est. profit", align: "right", cell: (c) => <Money value={c.estimatedNetProfit} /> },
          { header: "Result", cell: (c) => (<><Badge value={c.effectiveRecommendation} />{c.overrideRecommendation && <span className="block text-xs text-muted">Overridden</span>}</>) },
          { header: "Purchase", cell: (c) => c.purchaseItems[0]?.purchase.purchaseNumber ?? "—" },
        ]}
      />
      <Pagination meta={meta} onPage={(page) => setFilter({ ...filter, page })} />
    </>
  );
}
