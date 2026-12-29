/**
 * Form for choosing a new password. The `?token=` from the emailed link
 * proves who the visitor is, so without one there's no form to show.
 *
 * A Server Component that reads the URL, so wrap it in <Suspense>.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/page#searchparams-optional
 */
import { resetPassword } from "@/app/(auth)/actions";

export async function ResetPasswordForm({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  if (typeof token !== "string") return null;

  return (
    <form action={resetPassword} className="mt-6 grid gap-4">
      <input type="hidden" name="token" value={token} />
      <label className="grid gap-1">
        New password
        {/* Better Auth's default rules: 8 to 128 characters. */}
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          className="input"
        />
      </label>
      <button type="submit" className="btn btn-primary justify-self-start">
        Save password
      </button>
    </form>
  );
}
