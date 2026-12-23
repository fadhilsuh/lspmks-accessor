/** Where a signed-in user lands: after login, and when opening `/`. */
export const HOME = "/dashboard";

/**
 * Pages anyone may open. Every other page needs the session cookie (src/proxy.ts), so a new
 * public page that is missing here redirects to /login instead of leaking.
 */
export const PUBLIC_PAGES = [
  "/login",
  "/signup",
  "/invite",
  "/forgot-password",
  "/reset-password",
  "/design-system", // 404 in production builds
];

export function isPublicPage(pathname: string): boolean {
  return PUBLIC_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}
