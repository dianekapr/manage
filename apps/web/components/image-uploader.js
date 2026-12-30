"use client";

import { useState } from "react";
import { useAction } from "@/lib/use-api";
import { ConfirmButton, ErrorText } from "./ui";

/** One protected image slot with preview, replace and remove. */
export function ImageUploader({ title, path, exists, onChange }) {
  const { run, busy, error } = useAction();
  const [version, setVersion] = useState(0);
  const src = `/api${path}?v=${version}`;
  const done = () => {
    setVersion((v) => v + 1);
    return onChange();
  };

  function upload(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const form = new FormData();
    form.append("image", file);
    run("PUT", path, form, done);
  }

  return (
    <div>
      <p className="mb-1 text-sm font-medium">{title}</p>
      <div className="flex aspect-[11/17] w-40 items-center justify-center overflow-hidden rounded-lg border border-line bg-cream">
        {exists ? (
          <a href={src} target="_blank" rel="noreferrer">
            {/* Authenticated route, so next/image cannot optimise it. */}
            <img src={src} alt={`${title} of the card`} className="max-h-full" />
          </a>
        ) : (
          <span className="text-xs text-muted">No image</span>
        )}
      </div>
      <label className="mt-2 block text-sm">
        <span className="sr-only">{`Upload ${title.toLowerCase()} image`}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload} className="w-40 text-xs" />
      </label>
      {exists && (
        <div className="mt-2">
          <ConfirmButton title="Remove image?" message={`The ${title.toLowerCase()} image will be deleted.`} onConfirm={() => run("DELETE", path, undefined, done)}>
            Remove
          </ConfirmButton>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
