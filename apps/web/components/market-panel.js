"use client";

import { useState } from "react";
import { formatDate, todayInput } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";
import { Button, ConfirmButton, DataTable, ErrorText, Field, Money, Section } from "./ui";

const FIELDS = [
  ["observedOn", "Observed on", "date"],
  ["sourceName", "Source", "text"],
  ["meanPrice", "Mean price (Rp)", "number"],
  ["medianPrice", "Median price (Rp)", "number"],
  ["lowestPrice", "Lowest price (Rp)", "number"],
  ["comparableListingCount", "Comparable listings", "number"],
  ["wishedByCount", "Poca Market wished by", "number"],
  ["notes", "Notes", "text"],
];
const empty = () => ({ ...Object.fromEntries(FIELDS.map(([n]) => [n, ""])), observedOn: todayInput() });

export function MarketPanel({ cardVariantId }) {
  const [values, setValues] = useState(empty);
  const { data, reload } = useApi(`/market/observations?cardVariantId=${cardVariantId}`);
  const { run, busy, error } = useAction();
  const add = (e) => {
    e.preventDefault();
    run("POST", "/market/observations", { ...values, cardVariantId }, () => {
      setValues(empty());
      reload();
    });
  };

  return (
    <Section title="Market research">
      <p className="mb-3 text-sm text-muted">Listing prices are asking prices, not completed sales. Enter what you actually saw.</p>
      <form onSubmit={add}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FIELDS.map(([name, title, type]) => (
            <Field key={name} label={title} type={type} min={type === "number" ? "0" : undefined} required={name === "sourceName" || name === "observedOn"} value={values[name]} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
          ))}
        </div>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="my-3" disabled={busy}>Add observation</Button>
      </form>
      <DataTable
        rows={data}
        columns={[
          { header: "Date", cell: (o) => formatDate(o.observedOn) },
          { header: "Source", cell: (o) => o.sourceName },
          { header: "Mean (asking)", align: "right", cell: (o) => <Money value={o.meanPrice} /> },
          { header: "Median", align: "right", cell: (o) => <Money value={o.medianPrice} /> },
          { header: "Lowest", align: "right", cell: (o) => <Money value={o.lowestPrice} /> },
          { header: "Listings", align: "right", cell: (o) => o.comparableListingCount ?? "—" },
          { header: "Wished by", align: "right", cell: (o) => o.wishedByCount ?? "—" },
          {
            header: "",
            cell: (o) => (
              <ConfirmButton title="Delete observation?" message="This removes it from the price history." onConfirm={() => run("DELETE", `/market/observations/${o.id}`, undefined, reload)}>
                Delete
              </ConfirmButton>
            ),
          },
        ]}
      />
    </Section>
  );
}
