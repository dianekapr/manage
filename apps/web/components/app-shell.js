"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CsrfContext } from "@/lib/use-api";
import { LogoutButton } from "./logout-button";

const NAV = [
  ["Dashboard", "/"],
  ["Sourcing Research", "/sourcing"],
  ["Catalog", "/catalog"],
  ["Purchases", "/purchases"],
  ["Inventory", "/inventory"],
  ["Sales & Orders", null, "Phase 2"],
  ["Finance", null, "Phase 2"],
  ["Market Analytics", null, "Phase 3"],
  ["Settings", "/settings"],
];

export function AppShell({ user, csrfToken, children }) {
  const path = usePathname();
  const active = (href) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <CsrfContext.Provider value={csrfToken}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-3">
        <span className="font-display text-lg font-bold text-wine">Photocard Shop Manager</span>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted sm:inline">{user.email}</span>
          <LogoutButton csrfToken={csrfToken} />
        </div>
      </header>
      <div className="md:flex">
        <nav aria-label="Main" className="border-line md:min-h-[calc(100vh-3.6rem)] md:w-52 md:shrink-0 md:border-r">
          <ul className="flex gap-1 overflow-x-auto p-2 md:block">
            {NAV.map(([name, href, later]) => (
              <li key={name} className="shrink-0">
                {href ? (
                  <Link
                    href={href}
                    aria-current={active(href) ? "page" : undefined}
                    className={`block rounded-md px-3 py-2 text-sm ${active(href) ? "bg-wine font-semibold text-paper" : "hover:bg-paper"}`}
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="block px-3 py-2 text-sm text-muted/70">
                    {name} <span className="text-xs">({later})</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 flex-1 p-4">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </CsrfContext.Provider>
  );
}
