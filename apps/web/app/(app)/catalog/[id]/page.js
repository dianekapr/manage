"use client";

import { useParams, useRouter } from "next/navigation";
import { ImageUploader } from "@/components/image-uploader";
import { MarketPanel } from "@/components/market-panel";
import { ConfirmButton, ErrorText, LinkButton, PageHeader, Section } from "@/components/ui";
import { VariantForm } from "@/components/variant-form";
import { cardTitle } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";

export default function CardPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data: card, error, reload } = useApi(`/catalog/variants/${id}`);
  const action = useAction();
  if (!card) return <ErrorText>{error}</ErrorText>;
  const unused = !card._count.candidates && !card._count.purchaseItems && !card._count.inventoryItems;

  return (
    <div className="space-y-4">
      <PageHeader title={cardTitle(card)}>
        <LinkButton href={`/sourcing/new?card=${card.id}`}>Evaluate a seller offer</LinkButton>
        {unused && (
          <ConfirmButton title="Delete card?" message="Only possible while nothing refers to it." onConfirm={() => action.run("DELETE", `/catalog/variants/${id}`, undefined, () => router.push("/catalog"))}>
            Delete
          </ConfirmButton>
        )}
      </PageHeader>
      <ErrorText>{action.error}</ErrorText>
      <Section title="Details">
        <div className="flex flex-wrap gap-6">
          <div className="min-w-64 flex-1">
            <VariantForm card={card} onSaved={reload} />
            <p className="mt-3 text-sm text-muted">{card._count.inventoryItems} physical card(s) in inventory records.</p>
          </div>
          <ImageUploader title="Reference" path={`/catalog/variants/${id}/image`} exists={Boolean(card.referenceImagePath)} onChange={reload} />
        </div>
      </Section>
      <MarketPanel cardVariantId={id} />
    </div>
  );
}
