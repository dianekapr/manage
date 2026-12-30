import { LogoutButton } from "@/components/logout-button";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }) {
  const { user, csrfToken } = await requireSession();
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-3">
        <span className="font-display text-lg font-bold text-wine">Photocard Shop Manager</span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">{user.email}</span>
          <LogoutButton csrfToken={csrfToken} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </>
  );
}
