/**
 * A hidden form field that carries `?next=` (the page to return to after
 * signing in) from the URL into the sign-in forms.
 *
 * Reading `searchParams` needs the request, so the forms wrap this in
 * <Suspense>. The rest of the page stays in the instant static shell.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/page#searchparams-optional
 */
import { safeReturnTo } from "@/lib/return-to";

export async function ReturnToField({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return <input type="hidden" name="next" value={safeReturnTo(next)} />;
}
