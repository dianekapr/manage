import { NextResponse } from "next/server";

// Convenience redirect only. The API is what actually enforces authentication.
export function proxy(request) {
  if (request.cookies.has("psm_session")) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = { matcher: ["/((?!api|login|_next|favicon.ico).*)"] };
