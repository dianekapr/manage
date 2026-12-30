/** Browser-side call to the API. Throws an Error with a readable message. */
export async function apiPost(path, body, csrfToken) {
  const res = await fetch(`/api${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken && { "x-csrf-token": csrfToken }),
    },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error?.message ?? "Could not reach the server");
  return json.data;
}
