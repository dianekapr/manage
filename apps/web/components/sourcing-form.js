"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { apiRequest } from "@/lib/api";
import { dateInput, todayInput } from "@/lib/format";
import { useAction } from "@/lib/use-api";
import { CardPicker } from "./card-picker";
import { EvaluationResult } from "./evaluation";
import { Button, ErrorText, Field, Section } from "./ui";

const whole = z.string().regex(/^\d*$/, "Whole numbers only");
const needed = whole.min(1, "Required");
const schema = z.object({
  cardVariantId: z.string().min(1, "Choose a card"),
  sellerName: z.string().trim().min(1, "Required"),
  sellerReference: z.string(),
  notes: z.string(),
  researchDate: z.string().min(1, "Required"),
  sellerPrice: needed,
  meanMarketPrice: whole,
  medianMarketPrice: whole,
  lowestListingPrice: whole,
  comparableListingCount: whole,
  wishedByCount: whole,
  estimatedAcquisitionCost: whole,
  estimatedSellingPrice: whole,
  estimatedSellingCosts: whole,
});
const NAMES = Object.keys(schema.shape);

const GROUPS = [
  ["Seller offer", [["sellerName", "Seller name"], ["sellerReference", "Listing URL or reference"], ["sellerPrice", "Seller asking price (Rp)"], ["estimatedAcquisitionCost", "Estimated acquisition cost (Rp)"]]],
  ["Market", [["researchDate", "Research date", "date"], ["meanMarketPrice", "Mean market price (Rp)"], ["medianMarketPrice", "Median market price (Rp)"], ["lowestListingPrice", "Lowest comparable (Rp)"], ["comparableListingCount", "Comparable listings"], ["wishedByCount", "Poca Market wished by"]]],
  ["Plan", [["estimatedSellingPrice", "Estimated selling price (Rp)"], ["estimatedSellingCosts", "Estimated selling costs (Rp)"], ["notes", "Notes"]]],
];

const toForm = (candidate, cardId) =>
  Object.fromEntries(
    NAMES.map((name) => {
      if (name === "researchDate") return [name, candidate ? dateInput(candidate.researchDate) : todayInput()];
      if (name === "cardVariantId") return [name, candidate?.cardVariantId ?? cardId ?? ""];
      return [name, String(candidate?.[name] ?? "")];
    }),
  );

export function SourcingForm({ candidate, initialCard, onSaved }) {
  const { register, handleSubmit, setValue, getValues, control, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: toForm(candidate, initialCard?.id),
  });
  const cardVariantId = useWatch({ control, name: "cardVariantId" });
  const [preview, setPreview] = useState(null);
  const [note, setNote] = useState("");
  const action = useAction();

  /** The selling price follows the mean until the owner types their own. */
  const followMean = (mean) => {
    if (!getValues("estimatedSellingPrice")) setValue("estimatedSellingPrice", mean);
  };

  async function useLatest() {
    const { data } = await apiRequest("GET", `/market/observations?cardVariantId=${cardVariantId}`);
    const latest = data[0];
    if (!latest) return setNote("No observation recorded for this card yet.");
    const fill = { meanMarketPrice: latest.meanPrice, medianMarketPrice: latest.medianPrice, lowestListingPrice: latest.lowestPrice, comparableListingCount: latest.comparableListingCount, wishedByCount: latest.wishedByCount };
    for (const [name, value] of Object.entries(fill)) setValue(name, String(value ?? ""));
    setValue("researchDate", dateInput(latest.observedOn));
    followMean(fill.meanMarketPrice ?? "");
    setNote("Filled from the latest observation.");
  }

  const calculate = handleSubmit((values) => action.run("POST", "/sourcing/preview", values, setPreview));
  const save = handleSubmit((values) =>
    action.run(candidate ? "PUT" : "POST", candidate ? `/sourcing/${candidate.id}` : "/sourcing", values, onSaved),
  );

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <Section title="Card">
        <CardPicker value={cardVariantId} initial={candidate?.cardVariant ?? initialCard} error={errors.cardVariantId?.message} onChange={(id) => setValue("cardVariantId", id, { shouldValidate: true })} />
        {cardVariantId && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <Button variant="secondary" onClick={useLatest}>Use latest market research</Button>
            <span role="status">{note}</span>
          </div>
        )}
      </Section>
      {GROUPS.map(([title, fields]) => (
        <Section key={title} title={title}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map(([name, text, type]) => (
              <Field
                key={name}
                label={text}
                type={type ?? "text"}
                inputMode={/Price|Cost|Count/.test(name) ? "numeric" : undefined}
                error={errors[name]?.message}
                {...register(name, name === "meanMarketPrice" ? { onBlur: (e) => followMean(e.target.value) } : {})}
              />
            ))}
          </div>
        </Section>
      ))}
      {preview && <EvaluationResult result={preview} recommendation={preview.recommendation} />}
      <ErrorText>{action.error}</ErrorText>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={calculate} disabled={action.busy}>Calculate</Button>
        <Button type="submit" disabled={action.busy}>{candidate ? "Save and re-evaluate" : "Save candidate"}</Button>
      </div>
    </form>
  );
}
