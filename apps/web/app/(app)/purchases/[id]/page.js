"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PurchaseForm } from "@/components/purchase-form";
import { Badge, Button, ConfirmButton, DataTable, ErrorText, Field, Money, PageHeader, Section, StatCard } from "@/components/ui";
import { cardTitle, formatDate, formatIDR, todayInput } from "@/lib/format";
import { useAction, useApi } from "@/lib/use-api";

export default function PurchasePage() {
  const { id } = useParams();
  const { data: purchase, error, reload } = useApi(`/purchases/${id}`);
  const [selected, setSelected] = useState([]);
  const [receivedDate, setReceivedDate] = useState(todayInput);
  const [lost, setLost] = useState({});
  const [editing, setEditing] = useState(false);
  const action = useAction();
  if (!purchase) return <ErrorText>{error}</ErrorText>;

  const { status } = purchase;
  const receivable = status === "ORDERED" || status === "PARTIALLY_RECEIVED";
  const open = (item) => !item.receivedDate && !item.cancelledAt;
  const editable = !purchase.costsLockedAt && (status === "DRAFT" || status === "ORDERED");
  const post = (path, body, after) =>
    action.run("POST", `/purchases/${id}${path}`, body, () => {
      after?.();
      reload();
    });
  const openIds = purchase.items.filter(open).map((i) => i.id);
  const chosen = selected.filter((itemId) => openIds.includes(itemId));

  return (
    <div className="space-y-4">
      <PageHeader title={`${purchase.purchaseNumber} · ${purchase.sellerName}`}>
        <Badge value={status} />
        {status === "DRAFT" && <Button disabled={action.busy} onClick={() => post("/order", {})}>Mark as ordered</Button>}
        {editable && <Button variant="secondary" onClick={() => setEditing(!editing)}>{editing ? "Stop editing" : "Edit"}</Button>}
        {(status === "DRAFT" || status === "ORDERED") && (
          <ConfirmButton title="Cancel this purchase?" message="It stays in history and cannot be reopened." onConfirm={() => post("/cancel", {})}>
            Cancel purchase
          </ConfirmButton>
        )}
      </PageHeader>
      <ErrorText>{action.error}</ErrorText>

      {editing && editable ? (
        <PurchaseForm
          purchase={purchase}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard title="Card prices" value={formatIDR(purchase.totals.purchasePrice)} />
            <StatCard title="Shared costs" value={formatIDR(purchase.totals.sharedCost)} />
            <StatCard title="Total cost" value={formatIDR(purchase.totals.totalCost)} hint={`${formatDate(purchase.purchaseDate)}${purchase.costsLockedAt ? " · costs locked" : ""}`} />
          </div>
          <DataTable
            rows={purchase.items}
            columns={[
              {
                header: "Receive",
                cell: (i) =>
                  receivable && open(i) ? (
                    <input type="checkbox" aria-label={`Receive line ${i.lineNumber}`} checked={chosen.includes(i.id)} onChange={(e) => setSelected(e.target.checked ? [...chosen, i.id] : chosen.filter((x) => x !== i.id))} />
                  ) : null,
              },
              { header: "Card", cell: (i) => cardTitle(i.cardVariant) },
              { header: "Price", align: "right", cell: (i) => <Money value={i.purchasePrice} /> },
              { header: "Direct", align: "right", cell: (i) => <Money value={i.directAcquisitionCost} /> },
              { header: "Shared", align: "right", cell: (i) => <Money value={i.allocatedSharedCost} /> },
              { header: "HPP", align: "right", cell: (i) => <Money value={i.finalHpp} className="font-semibold" /> },
              {
                header: "State",
                cell: (i) => {
                  if (i.inventoryItem) return <Link className="underline" href={`/inventory/${i.inventoryItem.id}`}>{i.inventoryItem.sku}</Link>;
                  return i.cancelledAt ? <Badge value="CANCELLED" /> : <span className="text-muted">Not received</span>;
                },
              },
            ]}
          />
          {receivable && (
            <Section title="Receive cards">
              <div className="flex flex-wrap items-end gap-3">
                <Field label="Received on" type="date" max={todayInput()} value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
                <Button variant="secondary" onClick={() => setSelected(openIds)}>Select all</Button>
                <Button disabled={action.busy || !chosen.length} onClick={() => post("/receive", { itemIds: chosen, receivedDate }, () => setSelected([]))}>
                  Receive selected ({chosen.length})
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted">Receiving locks the costs and adds each card to inventory, awaiting inspection.</p>
            </Section>
          )}
          {(receivable || status === "DRAFT") && openIds.length > 0 && (
            <Section title="A card will never arrive">
              {purchase.items.filter(open).map((i) => (
                <div key={i.id} className="mb-2 flex flex-wrap items-end gap-3">
                  <span className="min-w-48 flex-1 text-sm">Line {i.lineNumber}: {cardTitle(i.cardVariant)}</span>
                  <Field label="Money not refunded (Rp)" inputMode="numeric" value={lost[i.id] ?? ""} onChange={(e) => setLost({ ...lost, [i.id]: e.target.value })} />
                  <ConfirmButton title="Cancel this card?" message="Any amount not refunded is recorded as an expense. This cannot be undone." onConfirm={() => post(`/items/${i.id}/cancel`, { unrecoveredAmount: lost[i.id] ?? "" })}>
                    Cancel card
                  </ConfirmButton>
                </div>
              ))}
            </Section>
          )}
          {purchase.notes && <p className="text-sm">Notes: {purchase.notes}</p>}
        </>
      )}
    </div>
  );
}
