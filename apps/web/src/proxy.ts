import { type NextRequest, NextResponse } from "next/server";
import { HOME, isPublicPage } from "@/shared/lib/routes";

// Must match the session cookie name set by apps/api. The API sets it through the /api
// rewrite in next.config.ts, so it is first-party for the web origin and readable here.
const SESSION_COOKIE = "session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Every page needs a session except the public ones (fail closed: a page missing from
  // PUBLIC_PAGES redirects instead of leaking). Presence check only; the API decides whether
  // the session is valid (401 → /login).
  if (isPublicPage(pathname)) return NextResponse.next();
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  // `/` has no page: send a signed-in user straight to HOME with a real 307.
  if (pathname === "/") return NextResponse.redirect(new URL(HOME, request.url));
  return NextResponse.next();
}

// Everything except /api (rewritten in next.config.ts), Next's assets and the icon files.
// Don't rewrite /api here: Next would send the internal API URL to the browser in the
// x-middleware-rewrite response header.
export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|icon\\.svg|favicon\\.ico|lsp-mks-logo\\.png).*)"],
};
