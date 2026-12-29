/**
 * Server Actions for signing up, in and out with Better Auth, with an email
 * and password or with Google, and for resetting a forgotten password.
 *
 * The forms post straight to these actions, so the sign-in pages work with
 * no client JavaScript. The `nextCookies` plugin (src/lib/auth.ts) lets
 * Better Auth set the session cookie from here.
 * Docs: https://www.better-auth.com/docs/integrations/next#server-action-cookies
 *       https://www.better-auth.com/docs/concepts/api
 */
"use server";

import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { safeReturnTo } from "@/lib/return-to";

/** Reads a text field from the submitted form. */
function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

/**
 * Sends an email/password request through Better Auth's HTTP handler
 * (/api/auth/*), then goes to `success`, or back to the form's `page` with
 * an error code that the page turns into a fixed message
 * (src/lib/auth-errors.ts). `keep` is what else that page needs in its URL
 * for another try.
 *
 * Why the HTTP handler instead of `auth.api.signInEmail(...)`? Better Auth's
 * rate limiting (by default 3 sign-in or sign-up attempts per 10 seconds per
 * IP address) only runs on HTTP requests. Direct `auth.api` calls skip it,
 * which would allow unlimited password guessing.
 * Docs: https://www.better-auth.com/docs/concepts/rate-limit
 *       https://www.better-auth.com/docs/concepts/api
 */
async function submit(
  page: string,
  path: string,
  body: object,
  success: string,
  keep: Record<string, string> = {},
) {
  const incoming = await headers();
  const baseURL = process.env.BETTER_AUTH_URL!;

  const response = await auth.handler(
    new Request(new URL(`/api/auth${path}`, baseURL), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Better Auth only accepts requests from its own origin (CSRF
        // protection). Next.js already checked this form's origin.
        origin: new URL(baseURL).origin,
        // The visitor's IP address (set by Next.js or your host), which
        // the rate limit counts by.
        "x-forwarded-for": incoming.get("x-forwarded-for") ?? "",
        "user-agent": incoming.get("user-agent") ?? "",
        cookie: incoming.get("cookie") ?? "",
      },
      body: JSON.stringify(body),
    }),
  );

  /*
   * Copy the session cookie from Better Auth's response onto ours. (The
   * `nextCookies` plugin does this for `auth.api` calls, but not for
   * requests through the handler.)
   * Docs: https://nextjs.org/docs/app/api-reference/functions/cookies
   */
  const setCookie = response.headers.get("set-cookie");
  if (setCookie) {
    const jar = await cookies();
    parseSetCookieHeader(setCookie).forEach((cookie, name) =>
      jar.set(name, cookie.value, toCookieOptions(cookie)),
    );
  }

  if (response.ok) redirect(success);

  // 429 means rate-limited. Otherwise Better Auth's JSON error has a code.
  const { code } = response.status === 429
    ? { code: "too_many_requests" }
    : await response.json().catch(() => ({ code: "unknown" }));
  const params = new URLSearchParams({ error: code ?? "unknown", ...keep });
  redirect(`${page}?${params}`);
}

/**
 * Where the emailed verification link leads: the sign-in page. It shows an
 * error if the link was bad. Otherwise the visitor is now signed in, so the
 * proxy (src/proxy.ts) sends them straight on to `next`.
 */
function afterVerifying(next: string) {
  return `/sign-in?${new URLSearchParams({ next })}`;
}

/*
 * Create an account. No one is signed in yet: they must open the emailed
 * link first, so go to the sign-in page, which tells them so.
 * Docs: https://www.better-auth.com/docs/authentication/email-password#sign-up
 */
export async function signUp(formData: FormData) {
  // The page to return to after signing in, checked to be on this site.
  const next = safeReturnTo(formData.get("next"));
  const body = {
    name: field(formData, "name"),
    email: field(formData, "email"),
    password: String(formData.get("password") ?? ""),
    callbackURL: afterVerifying(next),
  };
  const success = `/sign-in?${new URLSearchParams({ notice: "verify_email", next })}`;
  await submit("/sign-up", "/sign-up/email", body, success, { next });
}

/* Docs: https://www.better-auth.com/docs/authentication/email-password#sign-in */
export async function signIn(formData: FormData) {
  const next = safeReturnTo(formData.get("next"));
  const body = {
    email: field(formData, "email"),
    password: String(formData.get("password") ?? ""),
    // Used in the new verification email if they haven't verified yet.
    callbackURL: afterVerifying(next),
  };
  await submit("/sign-in", "/sign-in/email", body, next, { next });
}

/*
 * Email a link for choosing a new password. The answer is the same whether
 * or not the account exists.
 * Docs: https://www.better-auth.com/docs/authentication/email-password#request-password-reset
 */
export async function requestPasswordReset(formData: FormData) {
  await submit(
    "/forgot-password",
    "/request-password-reset",
    { email: field(formData, "email"), redirectTo: "/reset-password" },
    "/forgot-password?notice=reset_sent",
  );
}

/* Save the new password, using the one-time token from the emailed link. */
export async function resetPassword(formData: FormData) {
  const token = field(formData, "token");
  await submit(
    "/reset-password",
    "/reset-password",
    { token, newPassword: String(formData.get("password") ?? "") },
    "/sign-in?notice=password_reset",
    { token },
  );
}

/**
 * Starts "Sign in with Google". Better Auth returns Google's sign-in URL
 * and we send the browser there. Afterwards Google returns to
 * /api/auth/callback/google, which signs the user in (creating the account
 * the first time) and redirects to `callbackURL` (the `next` page). On
 * failure it goes to
 * `errorCallbackURL` with `?error=…`, which the sign-in page shows.
 * Docs: https://www.better-auth.com/docs/authentication/google
 *       https://www.better-auth.com/docs/concepts/oauth
 */
export async function signInWithGoogle(formData: FormData) {
  const next = safeReturnTo(formData.get("next"));
  const { url } = await auth.api.signInSocial({
    body: {
      provider: "google",
      callbackURL: next,
      errorCallbackURL: `/sign-in?${new URLSearchParams({ next })}`,
    },
    headers: await headers(),
  });
  if (!url) throw new Error("Google sign-in did not return a URL.");
  redirect(url);
}

/* Docs: https://www.better-auth.com/docs/basic-usage#signout */
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/sign-in");
}
