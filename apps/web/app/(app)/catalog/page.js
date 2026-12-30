"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, EmptyState, ErrorText, Field, FilterBar, LinkButton, PageHeader, Pagination, Section } from "@/components/ui";
import { VariantForm } from "@/components/variant-form";
import { CARD_TYPES, label } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";

export default function CatalogPage() {
  const [filter, setFilter] = useState({ search: "", memberId: "", unitId: "", eraId: "", cardType: "", sort: "-created", page: 1 });
  const { data: lookups } = useApi("/catalog/lookups");
  const { data, meta, error, reload } = useApi(`/catalog/variants${query(filter)}`);
  const set = (name) => (e) => setFilter({ ...filter, [name]: e.target.value, page: 1 });
  const options = (rows = []) => rows.map((r) => [r.id, r.name]);

  return (
    <>
      <PageHeader title="Catalog">
        <LinkButton variant="secondary" href="/catalog/setup">Members, units and eras</LinkButton>
      </PageHeader>
      <Section title="Add a card design" className="mb-4">
        <VariantForm onSaved={reload} />
      </Section>
      <FilterBar>
        <Field label="Search" value={filter.search} onChange={set("search")} />
        <Field as="select" label="Filter by member" placeholder="All" options={options(lookups?.members)} value={filter.memberId} onChange={set("memberId")} />
        <Field as="select" label="Filter by unit" placeholder="All" options={options(lookups?.units)} value={filter.unitId} onChange={set("unitId")} />
        <Field as="select" label="Filter by era" placeholder="All" options={options(lookups?.eras)} value={filter.eraId} onChange={set("eraId")} />
        <Field as="select" label="Filter by type" placeholder="All" options={CARD_TYPES.map((t) => [t, label(t)])} value={filter.cardType} onChange={set("cardType")} />
        <Field as="select" label="Sort" options={[["-created", "Newest"], ["name", "Name"], ["member", "Member"], ["era", "Era"]]} value={filter.sort} onChange={set("sort")} />
      </FilterBar>
      <ErrorText>{error}</ErrorText>
      <DataTable
        rows={data}
        empty={<EmptyState title="No cards found">Add your first card design above.</EmptyState>}
        columns={[
          { header: "Card", cell: (c) => <Link className="font-medium underline" href={`/catalog/${c.id}`}>{c.name}</Link> },
          { header: "Member", cell: (c) => c.member?.name ?? "Group" },
          { header: "Unit", cell: (c) => c.unit?.name ?? "—" },
          { header: "Era", cell: (c) => c.era.name },
          { header: "Type", cell: (c) => label(c.cardType) },
        ]}
      />
      <Pagination meta={meta} onPage={(page) => setFilter({ ...filter, page })} />
    </>
  );
}
