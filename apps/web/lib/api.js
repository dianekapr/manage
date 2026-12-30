/** Browser-side calls to the API. Errors carry a readable message and field errors. */
async function request(method, path, { body, csrfToken, form } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(csrfToken && { "x-csrf-token": csrfToken }),
    },
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const json = await res.json().catch(() => null);
  if (res.status === 401 && path !== "/auth/login") window.location.assign("/login");
  if (!res.ok) {
    const fields = json?.error?.fields;
    const detail = fields
      ? Object.entries(fields)
          .map(([name, message]) => `${name}: ${message}`)
          .join(". ")
      : null;
    throw new Error(detail ?? json?.error?.message ?? "Could not reach the server");
  }
  return json;
}

export const apiRequest = request;
export const apiPost = async (path, body, csrfToken) =>
  (await request("POST", path, { body: body ?? {}, csrfToken })).data;
