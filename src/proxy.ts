/**
 * Proxy: runs before a page is rendered, so it can redirect with a real
 * HTTP 307 instead of sending the page first.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
 *       https://www.better-auth.com/docs/integrations/next
 *
 * This is only a fast first check. The real protection stays in the pages
 * and in every Server Action, which check the session themselves. Next.js
 * recommends never relying on Proxy alone:
 * https://nextjs.org/docs/app/guides/data-security#authentication-and-authorization
 */
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { safeReturnTo } from "@/lib/return-to";

export async function proxy(request: NextRequest) {
  // Only redirect page visits. Form submissions (Server Actions are POST
  // requests) go through, and each action checks the session itself.
  if (request.method !== "GET") return NextResponse.next();

  const { pathname } = request.nextUrl;
  const hasSessionCookie = getSessionCookie(request) !== null;

  /*
   * Private pages: no session cookie means not signed in, so send the
   * visitor to sign-in. Checking that the cookie exists is enough here: it
   * needs no database, and if the cookie turns out to be stale, the page's
   * own check still redirects.
   */
  if (
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/billing")) &&
    !hasSessionCookie
  ) {
    // Remember the page they wanted, to return there after signing in.
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(signIn);
  }

  /*
   * Sign-in and sign-up pages: send signed-in users on (to `?next=` or the
   * dashboard).
   * Here the cookie alone isn't enough. A stale cookie (an expired or
   * revoked session) would send the user to /dashboard, which would send
   * them back here, in a loop. So when there is a cookie, confirm the
   * session is real first.
   * Docs: https://www.better-auth.com/docs/concepts/session-management
   */
  if (
    (pathname === "/sign-in" || pathname === "/sign-up") &&
    hasSessionCookie &&
    (await auth.api.getSession({ headers: request.headers }))
  ) {
    // Go to the `next` page if there is one, else the dashboard.
    const next = safeReturnTo(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(next, request.url));
  }

  return NextResponse.next();
}

/*
 * Run the proxy only on these paths, not on every request (CSS, images…).
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/proxy#matcher
 */
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/billing/:path*",
    "/sign-in",
    "/sign-up",
  ],
};
