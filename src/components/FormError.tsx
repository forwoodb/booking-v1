/**
 * Shows a message for the `?error=` code in the URL, put there by the auth
 * and admin actions, or by Better Auth after a Google sign-in. A `?notice=`
 * code shows good news instead, e.g. "Check your email". Only messages from
 * the fixed lists in src/lib/auth-errors.ts are shown, never the URL's text.
 *
 * Reading `searchParams` needs the request, so the page wraps this in
 * <Suspense>. The rest of the page stays in the instant static shell.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/page#searchparams-optional
 *
 * `role="alert"` makes screen readers announce an error at once, and
 * `role="status"` announces a notice politely.
 * Docs: https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Roles/alert_role
 */
import { authErrorMessage, noticeMessage } from "@/lib/auth-errors";

export async function FormError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; notice?: string | string[] }>;
}) {
  const { error, notice } = await searchParams;

  if (typeof error !== "string") {
    const message = typeof notice === "string" && noticeMessage(notice);
    return message ? (
      <p role="status" className="mt-4 text-green-800 dark:text-green-300">
        {message}
      </p>
    ) : null;
  }

  return (
    <p role="alert" className="mt-4 text-red-700 dark:text-red-300">
      {authErrorMessage(error)}
    </p>
  );
}
