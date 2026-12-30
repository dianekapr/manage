"use client";

import { useState } from "react";
import { cardTitle } from "@/lib/format";
import { query, useApi } from "@/lib/use-api";
import { Field } from "./ui";

/** Search the catalog and choose one card design. */
export function CardPicker({ value, initial, onChange, error, label = "Card" }) {
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState(initial);
  const { data } = useApi(`/catalog/variants${query({ search, pageSize: 50, sort: "-created" })}`);
  const cards = [...(data ?? [])];
  if (chosen && !cards.some((c) => c.id === chosen.id)) cards.unshift(chosen);

  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
      <Field label={`Search ${label.toLowerCase()}`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Member, era, version" />
      <Field
        as="select"
        label={label}
        error={error}
        value={value ?? ""}
        placeholder={cards.length ? "Choose a card" : "No cards found. Add one in Catalog."}
        options={cards.map((c) => [c.id, cardTitle(c)])}
        onChange={(e) => {
          const card = cards.find((c) => c.id === e.target.value);
          setChosen(card);
          onChange(e.target.value, card);
        }}
      />
    </div>
  );
}
