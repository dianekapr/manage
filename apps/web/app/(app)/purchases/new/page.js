"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PurchaseForm } from "@/components/purchase-form";
import { PageHeader } from "@/components/ui";
import { useApi } from "@/lib/use-api";

function NewPurchase() {
  const router = useRouter();
  const candidateId = useSearchParams().get("candidate");
  const { data: candidate, loading } = useApi(candidateId ? `/sourcing/${candidateId}` : null);
  if (loading) return <p className="text-sm text-muted">Loading…</p>;
  return <PurchaseForm candidate={candidate} onSaved={(saved) => router.push(`/purchases/${saved.id}`)} />;
}

export default function NewPurchasePage() {
  return (
    <>
      <PageHeader title="New purchase" />
      <Suspense>
        <NewPurchase />
      </Suspense>
    </>
  );
}
