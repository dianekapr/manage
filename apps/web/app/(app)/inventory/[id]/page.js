"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ImageUploader } from "@/components/image-uploader";
import { Badge, Button, ConfirmButton, ErrorText, Field, LinkButton, Money, PageHeader, Section } from "@/components/ui";
import { cardTitle, CONDITIONS, formatDate, label } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";

const conditions = CONDITIONS.map((c) => [c, label(c)]);

function Editor({ item, onDone }) {
  const [condition, setCondition] = useState(item.condition ?? "");
  const [conditionNotes, setNotes] = useState(item.conditionNotes ?? "");
  const [listingPrice, setPrice] = useState(String(item.listingPrice ?? ""));
  const action = useAction();
  const url = `/inventory/${item.id}`;
  const inspecting = ["INCOMING", "RETURNED"].includes(item.status);
  const listable = item.status === "AVAILABLE";

  return (
    <Section title={inspecting ? "Inspect this card" : "Condition and listing"}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field as="select" label="Condition" placeholder="Choose" options={conditions} value={condition} onChange={(e) => setCondition(e.target.value)} />
        <Field label="Condition notes" value={conditionNotes} onChange={(e) => setNotes(e.target.value)} />
        {listable && <Field label="Listing price (Rp)" inputMode="numeric" hint="Leave empty to unlist" value={listingPrice} onChange={(e) => setPrice(e.target.value)} />}
      </div>
      <ErrorText>{action.error}</ErrorText>
      <div className="mt-3 flex flex-wrap gap-2">
        {inspecting ? (
          <>
            <Button disabled={action.busy} onClick={() => action.run("POST", `${url}/inspect`, { condition, conditionNotes, result: "AVAILABLE" }, onDone)}>Passed: make available</Button>
            <Button variant="secondary" disabled={action.busy} onClick={() => action.run("POST", `${url}/inspect`, { condition, conditionNotes, result: "DAMAGED" }, onDone)}>Mark as damaged</Button>
          </>
        ) : (
          <>
            <Button disabled={action.busy} onClick={() => action.run("PATCH", url, { condition, conditionNotes, listingPrice }, onDone)}>Save</Button>
            {item.status === "AVAILABLE" && <Button variant="secondary" onClick={() => action.run("POST", `${url}/status`, { status: "DAMAGED" }, onDone)}>Mark as damaged</Button>}
            {item.status === "DAMAGED" && <Button variant="secondary" onClick={() => action.run("POST", `${url}/status`, { status: "AVAILABLE" }, onDone)}>Back to available</Button>}
          </>
        )}
        <ConfirmButton title="Write off this card?" message="It leaves stock for good, and its HPP is deducted from this month's business profit." onConfirm={() => action.run("POST", `${url}/status`, { status: "CANCELLED" }, onDone)}>
          Write off
        </ConfirmButton>
      </div>
    </Section>
  );
}

export default function InventoryItemPage() {
  const { id } = useParams();
  const { data: item, error, reload } = useApi(`/inventory/${id}`);
  if (!item) return <ErrorText>{error}</ErrorText>;
  const { purchase } = item.purchaseItem;
  const facts = [
    ["Card", <Link key="c" className="underline" href={`/catalog/${item.cardVariantId}`}>{cardTitle(item.cardVariant)}</Link>],
    ["Purchase", <Link key="p" className="underline" href={`/purchases/${purchase.id}`}>{purchase.purchaseNumber} · {purchase.sellerName}</Link>],
    ["Purchase price", <Money key="a" value={item.purchasePrice} />],
    ["Acquisition cost", <Money key="b" value={item.allocatedAcquisitionCost} />],
    ["HPP", <Money key="h" value={item.hpp} className="font-bold" />],
    ["Listing price", <Money key="l" value={item.listingPrice} />],
    ["Received", formatDate(item.receivedDate)],
    ["Listed", formatDate(item.listedAt)],
    ["Age", `${item.ageDays} days`],
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={item.sku}>
        <Badge value={item.status} />
        {item.status === "AVAILABLE" && <LinkButton href={`/orders/new?item=${item.id}`}>Create order</LinkButton>}
      </PageHeader>
      <Section>
        <div className="flex flex-wrap gap-6">
          <dl className="grid min-w-64 flex-1 gap-3 sm:grid-cols-2">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt className="text-xs text-muted">{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <ImageUploader title="Front" path={`/inventory/${id}/images/front`} exists={item.hasFront} onChange={reload} />
          <ImageUploader title="Back" path={`/inventory/${id}/images/back`} exists={item.hasBack} onChange={reload} />
        </div>
      </Section>
      {item.orders.length > 0 && (
        <Section title="Orders">
          <ul className="space-y-1 text-sm">
            {item.orders.map((o) => (
              <li key={o.id}>
                <Link className="mr-2 underline" href={`/orders/${o.id}`}>{o.orderNumber}</Link>
                <Badge value={o.status} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {!["SOLD", "CANCELLED", "RESERVED"].includes(item.status) && <Editor key={item.updatedAt} item={item} onDone={reload} />}
    </div>
  );
}
