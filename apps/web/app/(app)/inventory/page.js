"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, DataTable, EmptyState, ErrorText, Field, FilterBar, Money, PageHeader, Pagination } from "@/components/ui";
import { cardTitle, CONDITIONS, label } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";

const STATUSES = ["INCOMING", "AVAILABLE", "RESERVED", "SOLD", "DAMAGED", "RETURNED", "CANCELLED"];
const SORTS = [["-received", "Newest received"], ["-age", "Oldest stock"], ["-hpp", "Highest HPP"], ["hpp", "Lowest HPP"], ["-listing", "Highest listing price"], ["sku", "SKU"]];

export default function InventoryPage() {
  const [filter, setFilter] = useState({ search: "", status: "", condition: "", memberId: "", eraId: "", sort: "-received", page: 1 });
  const [view, setView] = useState("table");
  const { data: lookups } = useApi("/catalog/lookups");
  const { data, meta, error } = useApi(`/inventory${query(filter)}`);
  const set = (name) => (e) => setFilter({ ...filter, [name]: e.target.value, page: 1 });
  const options = (rows = []) => rows.map((r) => [r.id, r.name]);
  const link = (i) => <Link className="font-medium underline" href={`/inventory/${i.id}`}>{i.sku}</Link>;
  const empty = <EmptyState title="No cards found">Cards appear here when you receive a purchase.</EmptyState>;

  return (
    <>
      <PageHeader title="Inventory">
        <Button variant="secondary" onClick={() => setView(view === "table" ? "grid" : "table")}>{view === "table" ? "Grid view" : "Table view"}</Button>
        <a className="rounded-md border border-line bg-paper px-3 py-2 text-sm" href={`/api/inventory/export.csv${query({ ...filter, page: "", sort: "" })}`}>Export CSV</a>
      </PageHeader>
      <FilterBar>
        <Field label="Search SKU, member, era, version" value={filter.search} onChange={set("search")} />
        <Field as="select" label="Status" placeholder="All" options={STATUSES.map((s) => [s, label(s)])} value={filter.status} onChange={set("status")} />
        <Field as="select" label="Condition" placeholder="All" options={CONDITIONS.map((s) => [s, label(s)])} value={filter.condition} onChange={set("condition")} />
        <Field as="select" label="Member" placeholder="All" options={options(lookups?.members)} value={filter.memberId} onChange={set("memberId")} />
        <Field as="select" label="Era" placeholder="All" options={options(lookups?.eras)} value={filter.eraId} onChange={set("eraId")} />
        <Field as="select" label="Sort" options={SORTS} value={filter.sort} onChange={set("sort")} />
      </FilterBar>
      <ErrorText>{error}</ErrorText>
      {view === "table" || !data?.length ? (
        <DataTable
          rows={data}
          empty={empty}
          columns={[
            { header: "SKU", cell: link },
            { header: "Card", cell: (i) => cardTitle(i.cardVariant) },
            { header: "Condition", cell: (i) => label(i.condition) },
            { header: "Status", cell: (i) => <Badge value={i.status} /> },
            { header: "HPP", align: "right", cell: (i) => <Money value={i.hpp} /> },
            { header: "Listing", align: "right", cell: (i) => <Money value={i.listingPrice} /> },
            { header: "Age", align: "right", cell: (i) => `${i.ageDays} d` },
          ]}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {data.map((i) => (
            <li key={i.id} className="rounded-xl border border-line bg-paper p-2 text-sm">
              <div className="mb-2 flex aspect-[11/17] items-center justify-center overflow-hidden rounded-lg bg-cream">
                {i.hasFront ? (
                  <img src={`/api/inventory/${i.id}/images/front`} alt={`Front of ${i.sku}`} loading="lazy" className="max-h-full" />
                ) : (
                  <span className="text-xs text-muted">No image</span>
                )}
              </div>
              {link(i)} <Badge value={i.status} />
              <p className="truncate">{cardTitle(i.cardVariant)}</p>
              <Money value={i.hpp} />
            </li>
          ))}
        </ul>
      )}
      <Pagination meta={meta} onPage={(page) => setFilter({ ...filter, page })} />
    </>
  );
}
