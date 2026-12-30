import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const api = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4200";

export async function requireSession() {
  const res = await fetch(`${api}/api/auth/me`, {
    headers: { cookie: (await cookies()).toString() },
    cache: "no-store",
  });
  if (res.status === 401) redirect("/login");
  if (!res.ok) throw new Error("The API is unavailable");
  return (await res.json()).data;
}
