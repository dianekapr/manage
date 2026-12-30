"use client";

import { useState } from "react";
import { Button, ErrorText, Field, PageHeader, Section } from "@/components/ui";
import { CHANNELS, label } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";

const FIELDS = [
  ["minNetProfit", "Minimum net profit (Rp)"],
  ["wishlistThreshold", "Wishlist screen (wished by above)"],
  ["minComparableListings", "REVIEW below this many listings"],
  ["maxResearchAgeDays", "REVIEW when research is older than (days)"],
  ["maxMeanMedianGapPct", "REVIEW when median differs from mean by more than (%)"],
  ["maxNegotiationDiscountPct", "NEGOTIATE up to this discount (%)"],
  ["maxUploadMb", "Maximum image size (MB)"],
];

function SettingsForm({ initial }) {
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { run, busy, error } = useAction();
  const setPreset = (channel, name, value) => {
    setSaved(false);
    const preset = { ...values.feePresets[channel], [name]: value };
    setValues({ ...values, feePresets: { ...values.feePresets, [channel]: preset } });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("PUT", "/settings", values, () => setSaved(true));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(([name, title]) => (
          <Field
            key={name}
            label={title}
            type="number"
            min="0"
            required
            value={values[name]}
            onChange={(e) => {
              setSaved(false);
              setValues({ ...values, [name]: e.target.value });
            }}
          />
        ))}
      </div>
      <h2 className="mb-1 mt-5 font-display text-lg font-bold text-wine">Fee presets</h2>
      <p className="mb-3 text-sm text-muted">Used to fill in a new order. You can change every figure on the order.</p>
      {CHANNELS.map((channel) => (
        <fieldset key={channel} className="mb-3">
          <legend className="mb-1 text-sm font-semibold">{label(channel)}</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {[["marketplaceFeePct", "Marketplace fee (%)", "0.01"], ["paymentFee", "Payment fee (Rp)", "1"], ["packagingCost", "Packaging (Rp)", "1"]].map(([name, title, step]) => (
              <Field key={name} label={title} type="number" min="0" step={step} required value={values.feePresets[channel][name]} onChange={(e) => setPreset(channel, name, e.target.value)} />
            ))}
          </div>
        </fieldset>
      ))}
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex items-center gap-3">
        <Button type="submit" disabled={busy}>Save settings</Button>
        {saved && <span role="status" className="text-sm">Saved</span>}
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { data, error } = useApi("/settings");
  return (
    <>
      <PageHeader title="Settings" />
      <ErrorText>{error}</ErrorText>
      <Section>
        <p className="mb-3 text-sm text-muted">Changes apply to new evaluations and orders. Saved results keep the values they were recorded with.</p>
        {data && <SettingsForm initial={data} />}
      </Section>
    </>
  );
}
