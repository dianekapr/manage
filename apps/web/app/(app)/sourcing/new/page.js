"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SourcingForm } from "@/components/sourcing-form";
import { PageHeader } from "@/components/ui";
import { useApi } from "@/lib/use-api";

function NewCandidate() {
  const router = useRouter();
  const cardId = useSearchParams().get("card");
  const { data: card, loading } = useApi(cardId ? `/catalog/variants/${cardId}` : null);
  if (loading) return <p className="text-sm text-muted">Loading…</p>;
  return <SourcingForm initialCard={card} onSaved={(saved) => router.push(`/sourcing/${saved.id}`)} />;
}

export default function NewCandidatePage() {
  return (
    <>
      <PageHeader title="New candidate" />
      <Suspense>
        <NewCandidate />
      </Suspense>
    </>
  );
}
