"use client";

import { useForm } from "react-hook-form";
import { CARD_TYPES, label } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";
import { Button, ErrorText, Field } from "./ui";

export function VariantForm({ card, onSaved }) {
  const { data } = useApi("/catalog/lookups");
  if (!data) return <p className="text-sm text-muted">Loading…</p>;
  return <Form card={card} lookups={data} onSaved={onSaved} />;
}

function Form({ card, lookups, onSaved }) {
  const { run, busy, error } = useAction();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: {
      memberId: card?.memberId ?? "",
      unitId: card?.unitId ?? "",
      eraId: card?.eraId ?? "",
      cardType: card?.cardType ?? "ALBUM",
      name: card?.name ?? "",
      description: card?.description ?? "",
    },
  });
  const options = (rows) => rows.map((r) => [r.id, r.name]);
  const required = { required: "Required" };
  const submit = handleSubmit((values) =>
    run(card ? "PUT" : "POST", card ? `/catalog/variants/${card.id}` : "/catalog/variants", values, (saved) => {
      if (!card) reset({ ...values, name: "", description: "" });
      onSaved(saved);
    }),
  );

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field as="select" label="Member" placeholder="Unit or group card" options={options(lookups.members)} {...register("memberId")} />
        <Field as="select" label="Unit" placeholder="None" options={options(lookups.units)} {...register("unitId")} />
        <Field as="select" label="Era / album" placeholder="Choose an era" options={options(lookups.eras)} error={errors.eraId?.message} {...register("eraId", required)} />
        <Field as="select" label="Card type" options={CARD_TYPES.map((t) => [t, label(t)])} {...register("cardType")} />
        <Field label="Version / card name" error={errors.name?.message} {...register("name", required)} />
        <Field label="Description" {...register("description")} />
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" className="mt-3" disabled={busy}>
        {card ? "Save card" : "Add card"}
      </Button>
    </form>
  );
}
