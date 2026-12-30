"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { OrderForm } from "@/components/order-form";
import { PageHeader } from "@/components/ui";
import { useApi } from "@/lib/use-api";

function NewOrder() {
  const router = useRouter();
  const itemId = useSearchParams().get("item");
  const { data: item, loading } = useApi(itemId ? `/inventory/${itemId}` : null);
  if (loading) return <p className="text-sm text-muted">Loading…</p>;
  return <OrderForm initialItem={item?.status === "AVAILABLE" ? item : undefined} onSaved={(order) => router.push(`/orders/${order.id}`)} />;
}

export default function NewOrderPage() {
  return (
    <>
      <PageHeader title="New order" />
      <Suspense>
        <NewOrder />
      </Suspense>
    </>
  );
}
