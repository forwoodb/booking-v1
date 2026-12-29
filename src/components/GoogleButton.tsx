/**
 * "Continue with Google" button. A small form that posts to the
 * `signInWithGoogle` Server Action, so it needs no client JavaScript.
 * It works for both signing in and signing up: Better Auth creates the
 * account the first time.
 * Docs: https://www.better-auth.com/docs/authentication/google
 */
import { Suspense } from "react";

import { signInWithGoogle } from "@/app/(auth)/actions";
import { ReturnToField } from "@/components/ReturnToField";

export function GoogleButton({
  searchParams,
}: {
  /** The page's search params, for the `?next=` return-to page. */
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <form action={signInWithGoogle} className="mt-6">
      {/* Where to go after signing in (see src/lib/return-to.ts). */}
      <Suspense>
        <ReturnToField searchParams={searchParams} />
      </Suspense>
      <button type="submit" className="btn btn-secondary">
        Continue with Google
      </button>
    </form>
  );
}
