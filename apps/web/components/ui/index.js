"use client";

import Link from "next/link";
import { useId, useRef } from "react";
import { formatIDR, label as humanize } from "@/lib/format";

const BUTTON = {
  primary: "bg-wine text-paper hover:bg-cherry",
  secondary: "border border-line bg-paper hover:border-wine",
  danger: "border border-cherry text-cherry hover:bg-cherry hover:text-paper",
};
const base = "inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium disabled:opacity-50";

export const Button = ({ variant = "primary", className = "", ...props }) => (
  <button type="button" className={`${base} ${BUTTON[variant]} ${className}`} {...props} />
);
export const LinkButton = ({ variant = "primary", ...props }) => (
  <Link className={`${base} ${BUTTON[variant]}`} {...props} />
);

const control = "w-full rounded-md border border-line bg-white px-3 py-2 text-sm disabled:bg-cream";

/** A labelled control. Extra props (including react-hook-form's) go to the element. */
export function Field({ label, hint, error, as = "input", options, placeholder, className = "", ...props }) {
  const id = useId();
  const Tag = as;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {as === "select" ? (
        <select id={id} className={control} aria-invalid={Boolean(error)} {...props}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      ) : (
        <Tag id={id} className={control} aria-invalid={Boolean(error)} placeholder={placeholder} {...props} />
      )}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-sm text-cherry">{error}</p>}
    </div>
  );
}

export const PageHeader = ({ title, children }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
    <h1 className="font-display text-2xl font-bold">{title}</h1>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export const Section = ({ title, children, className = "" }) => (
  <section className={`rounded-xl border border-line bg-paper p-4 ${className}`}>
    {title && <h2 className="mb-3 font-display text-lg font-bold text-wine">{title}</h2>}
    {children}
  </section>
);

export const FilterBar = ({ children }) => (
  <div className="mb-4 grid gap-3 rounded-xl border border-line bg-paper p-3 sm:grid-cols-2 lg:grid-cols-5">
    {children}
  </div>
);

export const Money = ({ value, className = "" }) => (
  <span className={`tabular-nums ${Number(value) < 0 ? "text-cherry" : ""} ${className}`}>{formatIDR(value)}</span>
);

export const StatCard = ({ title, value, hint }) => (
  <div className="rounded-xl border border-line border-l-4 border-l-wine bg-paper p-4">
    <p className="text-sm text-muted">{title}</p>
    <p className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</p>
    {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
  </div>
);

const TONES = {
  good: "bg-emerald-100 text-emerald-900",
  warn: "bg-amber-100 text-amber-900",
  bad: "bg-rose-100 text-rose-900",
  info: "bg-sky-100 text-sky-900",
  plain: "bg-stone-200 text-stone-800",
};
const STATUS_TONE = {
  BUY: "good", AVAILABLE: "good", RECEIVED: "good",
  NEGOTIATE: "warn", REVIEW: "info", PARTIALLY_RECEIVED: "warn", INCOMING: "info", ORDERED: "info",
  SKIP: "bad", DAMAGED: "bad", CANCELLED: "bad",
  CONFIRMED: "info", SHIPPED: "warn", COMPLETED: "good", REFUNDED: "bad",
  RETURNED: "warn", PAID: "good", ON_HOLD: "warn", PENDING: "info",
};

export const Badge = ({ value, children }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONES[STATUS_TONE[value] ?? "plain"]}`}>
    {children ?? humanize(value)}
  </span>
);

export const EmptyState = ({ title, children }) => (
  <div className="rounded-xl border border-dashed border-line bg-paper p-8 text-center">
    <p className="font-display text-lg font-bold">{title}</p>
    <div className="mt-2 text-sm text-muted">{children}</div>
  </div>
);

export const ErrorText = ({ children }) =>
  children ? (
    <p role="alert" className="my-2 text-sm text-cherry">
      {children}
    </p>
  ) : null;

/** columns: [{ header, cell(row), align }] */
export function DataTable({ columns, rows, empty }) {
  if (!rows) return <p className="text-sm text-muted">Loading…</p>;
  if (rows.length === 0) return empty ?? <EmptyState title="Nothing here yet" />;
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-paper">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-cream">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={`px-3 py-2 font-semibold ${c.align === "right" ? "text-right" : ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-0">
              {columns.map((c) => (
                <td key={c.header} className={`px-3 py-2 align-top ${c.align === "right" ? "text-right" : ""}`}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total <= meta.pageSize) return null;
  const pages = Math.ceil(meta.total / meta.pageSize);
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-sm">
      <Button variant="secondary" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Previous
      </Button>
      <span>
        Page {meta.page} of {pages} ({meta.total})
      </span>
      <Button variant="secondary" disabled={meta.page >= pages} onClick={() => onPage(meta.page + 1)}>
        Next
      </Button>
    </div>
  );
}

/** A button that asks before doing something hard to undo. */
export function ConfirmButton({ children, title, message, onConfirm, variant = "danger", disabled }) {
  const dialog = useRef(null);
  return (
    <>
      <Button variant={variant} disabled={disabled} onClick={() => dialog.current.showModal()}>
        {children}
      </Button>
      <dialog ref={dialog} className="m-auto w-[min(92vw,26rem)] rounded-xl border border-line bg-paper p-5 text-cocoa backdrop:bg-black/40">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <p className="mt-2 text-sm">{message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => dialog.current.close()}>
            Keep as is
          </Button>
          <Button
            onClick={() => {
              dialog.current.close();
              onConfirm();
            }}
          >
            Confirm
          </Button>
        </div>
      </dialog>
    </>
  );
}
