/**
 * "Return to" support: after signing in, send users back to the page they
 * were trying to open (e.g. /admin), passed along as `?next=/admin`.
 *
 * `next` comes from the URL, so anyone can change it. Only paths on this
 * site are accepted; anything else falls back to the dashboard. Otherwise a
 * crafted link such as `/sign-in?next=https://evil.example` would send
 * users to another site right after they sign in (an "open redirect").
 * See https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
 */
export const DEFAULT_RETURN_TO = "/dashboard";

/** `value` if it's a path on this site, otherwise the dashboard. */
export function safeReturnTo(value: unknown) {
  if (typeof value !== "string") return DEFAULT_RETURN_TO;
  // Must start with a single "/". "//evil.example" and "/\evil.example"
  // are read by browsers as other sites, so they're rejected.
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  ) {
    return DEFAULT_RETURN_TO;
  }
  // Resolve against a placeholder origin: if the result leaves it, reject.
  const url = new URL(value, "http://n");
  return url.origin === "http://n"
    ? url.pathname + url.search + url.hash
    : DEFAULT_RETURN_TO;
}
