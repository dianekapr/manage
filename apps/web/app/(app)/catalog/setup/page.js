"use client";

import { useState } from "react";
import { Button, ErrorText, Field, PageHeader, Section } from "@/components/ui";
import { useAction, useApi } from "@/lib/use-api";

function AddForm({ path, fields, onDone, submit }) {
  const empty = Object.fromEntries(fields.map((f) => [f.name, ""]));
  const [values, setValues] = useState(empty);
  const { run, busy, error } = useAction();
  return (
    <form
      className="mb-3"
      onSubmit={(e) => {
        e.preventDefault();
        const body = { ...values };
        if ("unitId" in body && path.endsWith("members")) {
          body.unitIds = body.unitId ? [body.unitId] : [];
          delete body.unitId;
        }
        run("POST", path, body, () => {
          setValues(empty);
          onDone();
        });
      }}
    >
      <div className="grid gap-2">
        {fields.map(({ name, ...field }) => (
          <Field key={name} {...field} value={values[name]} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" className="mt-2" disabled={busy}>{submit}</Button>
    </form>
  );
}

/** `body` rebuilds the full record with the new name. */
function Rename({ path, name, body, onDone }) {
  const { run, error } = useAction();
  return (
    <>
      <button
        type="button"
        className="ml-2 text-xs text-muted underline"
        aria-label={`Rename ${name}`}
        onClick={() => {
          const next = window.prompt("New name", name)?.trim();
          if (next && next !== name) run("PUT", path, body(next), onDone);
        }}
      >
        Rename
      </button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

export default function CatalogSetupPage() {
  const { data, error, reload } = useApi("/catalog/lookups");
  const units = (data?.units ?? []).map((u) => [u.id, u.name]);
  const unitName = (id) => data.units.find((u) => u.id === id)?.name;

  return (
    <>
      <PageHeader title="Members, units and eras" />
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Units">
          <AddForm path="/catalog/units" submit="Add unit" onDone={reload} fields={[{ name: "name", label: "Unit name", required: true }]} />
          <ul className="text-sm">
            {data?.units.map((u) => (
              <li key={u.id}>
                {u.name}
                <Rename path={`/catalog/units/${u.id}`} name={u.name} body={(name) => ({ name })} onDone={reload} />
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Members">
          <AddForm
            path="/catalog/members"
            submit="Add member"
            onDone={reload}
            fields={[
              { name: "name", label: "Member name", required: true },
              { name: "unitId", label: "Main unit", as: "select", options: units, placeholder: "None" },
            ]}
          />
          <ul className="text-sm">
            {data?.members.map((m) => (
              <li key={m.id}>
                {m.name} <span className="text-muted">{m.units.map((u) => unitName(u.unitId)).join(", ")}</span>
                <Rename path={`/catalog/members/${m.id}`} name={m.name} body={(name) => ({ name, isActive: m.isActive, unitIds: m.units.map((u) => u.unitId) })} onDone={reload} />
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Eras and albums">
          <AddForm
            path="/catalog/eras"
            submit="Add era"
            onDone={reload}
            fields={[
              { name: "name", label: "Era name", required: true },
              { name: "unitId", label: "Era unit", as: "select", options: units, placeholder: "None" },
              { name: "releaseDate", label: "Release date", type: "date" },
            ]}
          />
          <ul className="text-sm">
            {data?.eras.map((e) => (
              <li key={e.id}>
                {e.name}
                <Rename path={`/catalog/eras/${e.id}`} name={e.name} body={(name) => ({ name, unitId: e.unitId, releaseDate: e.releaseDate?.slice(0, 10) })} onDone={reload} />
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}
