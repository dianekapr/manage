"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { dateInput, todayInput } from "@/lib/format";
import { useAction } from "@/lib/use-api";
import { CardPicker } from "./card-picker";
import { Button, ErrorText, Field, Section } from "./ui";

const whole = z.string().regex(/^\d*$/, "Whole rupiah only");
const schema = z.object({
  sellerName: z.string().trim().min(1, "Required"),
  purchaseDate: z.string().min(1, "Required"),
  shippingCost: whole,
  paymentFee: whole,
  otherSharedCost: whole,
  notes: z.string(),
  items: z
    .array(
      z.object({
        cardVariantId: z.string().min(1, "Choose a card"),
        sourcingCandidateId: z.string(),
        purchasePrice: whole.min(1, "Required"),
        directAcquisitionCost: whole,
        notes: z.string(),
        card: z.any(),
      }),
    )
    .min(1, "Add at least one card"),
});

const line = (item = {}) => ({
  cardVariantId: item.cardVariantId ?? "",
  sourcingCandidateId: item.sourcingCandidateId ?? "",
  purchasePrice: String(item.purchasePrice ?? ""),
  directAcquisitionCost: String(item.directAcquisitionCost ?? ""),
  notes: item.notes ?? "",
  card: item.cardVariant ?? null,
});

export function PurchaseForm({ purchase, candidate, onSaved }) {
  const action = useAction();
  const { register, handleSubmit, setValue, control, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      sellerName: purchase?.sellerName ?? candidate?.sellerName ?? "",
      purchaseDate: purchase ? dateInput(purchase.purchaseDate) : todayInput(),
      shippingCost: String(purchase?.shippingCost ?? ""),
      paymentFee: String(purchase?.paymentFee ?? ""),
      otherSharedCost: String(purchase?.otherSharedCost ?? ""),
      notes: purchase?.notes ?? "",
      items: purchase
        ? purchase.items.filter((i) => !i.cancelledAt).map(line)
        : [line(candidate && { cardVariantId: candidate.cardVariantId, cardVariant: candidate.cardVariant, sourcingCandidateId: candidate.id, purchasePrice: candidate.sellerPrice })],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });

  const submit = handleSubmit(({ items, ...header }) =>
    action.run(
      purchase ? "PUT" : "POST",
      purchase ? `/purchases/${purchase.id}` : "/purchases",
      { ...header, items: items.map(({ card, ...item }) => item) },
      onSaved,
    ),
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Section title="Seller and shared costs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Seller" error={errors.sellerName?.message} {...register("sellerName")} />
          <Field label="Purchase date" type="date" error={errors.purchaseDate?.message} {...register("purchaseDate")} />
          <Field label="Shipping cost (Rp)" inputMode="numeric" error={errors.shippingCost?.message} {...register("shippingCost")} />
          <Field label="Payment fee (Rp)" inputMode="numeric" error={errors.paymentFee?.message} {...register("paymentFee")} />
          <Field label="Other shared costs (Rp)" inputMode="numeric" error={errors.otherSharedCost?.message} {...register("otherSharedCost")} />
          <Field label="Purchase notes" {...register("notes")} />
        </div>
        <p className="mt-2 text-xs text-muted">Shared costs are split between cards in proportion to price.</p>
      </Section>
      <Section title="Cards">
        {fields.map((field, index) => (
          <fieldset key={field.id} className="mb-4 border-b border-line pb-4">
            <legend className="text-sm font-semibold">Card {index + 1}</legend>
            <CardPicker
              value={items[index]?.cardVariantId}
              initial={field.card}
              error={errors.items?.[index]?.cardVariantId?.message}
              onChange={(id) => {
                setValue(`items.${index}.cardVariantId`, id, { shouldValidate: true });
                // A research link only makes sense for the card it was made for.
                setValue(`items.${index}.sourcingCandidateId`, "");
              }}
            />
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              <Field label="Price (Rp)" inputMode="numeric" error={errors.items?.[index]?.purchasePrice?.message} {...register(`items.${index}.purchasePrice`)} />
              <Field label="Direct cost (Rp)" inputMode="numeric" error={errors.items?.[index]?.directAcquisitionCost?.message} {...register(`items.${index}.directAcquisitionCost`)} />
              <Field label="Card notes" {...register(`items.${index}.notes`)} />
            </div>
            {fields.length > 1 && (
              <Button variant="secondary" className="mt-2" onClick={() => remove(index)}>Remove card {index + 1}</Button>
            )}
          </fieldset>
        ))}
        <Button variant="secondary" onClick={() => append(line())}>Add another card</Button>
      </Section>
      <ErrorText>{action.error}</ErrorText>
      <Button type="submit" disabled={action.busy}>{purchase ? "Save changes" : "Save draft"}</Button>
    </form>
  );
}
