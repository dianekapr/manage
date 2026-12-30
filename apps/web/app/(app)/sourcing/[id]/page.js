"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EvaluationResult } from "@/components/evaluation";
import { SourcingForm } from "@/components/sourcing-form";
import { Button, ErrorText, Field, LinkButton, PageHeader, Section } from "@/components/ui";
import { cardTitle, label } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";

export default function CandidatePage() {
  const { id } = useParams();
  const { data: candidate, error, reload } = useApi(`/sourcing/${id}`);
  const [override, setOverride] = useState({ recommendation: "BUY", reason: "" });
  const action = useAction();
  if (!candidate) return <ErrorText>{error}</ErrorText>;
  const purchase = candidate.purchaseItems[0]?.purchase;

  return (
    <div className="space-y-4">
      <PageHeader title={cardTitle(candidate.cardVariant)}>
        {!purchase && <LinkButton href={`/purchases/new?candidate=${candidate.id}`}>Record purchase</LinkButton>}
      </PageHeader>
      <EvaluationResult result={candidate} recommendation={candidate.effectiveRecommendation} />

      <Section title="Manual override">
        {candidate.overrideRecommendation && (
          <p className="mb-3 text-sm">
            Calculated result was <b>{label(candidate.recommendation)}</b>. Overridden to <b>{label(candidate.overrideRecommendation)}</b>: {candidate.overrideReason}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
          <Field as="select" label="Override to" options={["BUY", "NEGOTIATE", "SKIP", "REVIEW"].map((r) => [r, label(r)])} value={override.recommendation} onChange={(e) => setOverride({ ...override, recommendation: e.target.value })} />
          <Field label="Reason (required)" value={override.reason} onChange={(e) => setOverride({ ...override, reason: e.target.value })} />
        </div>
        <ErrorText>{action.error}</ErrorText>
        <div className="mt-3 flex gap-2">
          <Button disabled={action.busy} onClick={() => action.run("POST", `/sourcing/${id}/override`, override, reload)}>Apply override</Button>
          {candidate.overrideRecommendation && (
            <Button variant="secondary" onClick={() => action.run("DELETE", `/sourcing/${id}/override`, undefined, reload)}>Remove override</Button>
          )}
        </div>
      </Section>

      {purchase ? (
        <p className="text-sm">
          Bought on <Link className="underline" href={`/purchases/${purchase.id}`}>{purchase.purchaseNumber}</Link>, so the research is now read-only.
        </p>
      ) : (
        <SourcingForm key={candidate.updatedAt} candidate={candidate} onSaved={reload} />
      )}
    </div>
  );
}
