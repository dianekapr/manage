"use client";

import { apiPost } from "@/lib/api";

export function LogoutButton({ csrfToken }) {
  async function logout() {
    try {
      await apiPost("/auth/logout", {}, csrfToken);
    } finally {
      window.location.assign("/login");
    }
  }
  return (
    <button
      type="button"
      onClick={logout}
      className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-cherry hover:text-cherry"
    >
      Sign out
    </button>
  );
}
