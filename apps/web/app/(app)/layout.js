import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }) {
  const { user, csrfToken } = await requireSession();
  return (
    <AppShell user={user} csrfToken={csrfToken}>
      {children}
    </AppShell>
  );
}
