/**
 * Email and password form for the sign-in and sign-up pages.
 *
 * A Server Component: the form posts straight to a Server Action, so it
 * works with no client JavaScript.
 * Docs: https://nextjs.org/docs/app/guides/forms
 *
 * The `autoComplete` values let password managers fill in and save logins.
 * Docs: https://developer.mozilla.org/docs/Web/HTML/Attributes/autocomplete
 */
import { Suspense } from "react";

import { signIn, signUp } from "@/app/(auth)/actions";
import { ReturnToField } from "@/components/ReturnToField";

type Props = {
  mode: "sign-in" | "sign-up";
  /** The page's search params, for the `?next=` return-to page. */
  searchParams: Promise<{ next?: string | string[] }>;
};

export function AuthForm({ mode, searchParams }: Props) {
  const isSignUp = mode === "sign-up";

  return (
    <form action={isSignUp ? signUp : signIn} className="mt-6 grid gap-4">
      {/* Where to go after signing in (see src/lib/return-to.ts). */}
      <Suspense>
        <ReturnToField searchParams={searchParams} />
      </Suspense>
      {isSignUp && (
        <label className="grid gap-1">
          Name
          <input name="name" required autoComplete="name" className="input" />
        </label>
      )}
      <label className="grid gap-1">
        Email
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="input"
        />
      </label>
      <label className="grid gap-1">
        Password
        {/* Better Auth's default rules: 8 to 128 characters. */}
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete={isSignUp ? "new-password" : "current-password"}
          className="input"
        />
      </label>
      <button type="submit" className="btn btn-primary justify-self-start">
        {isSignUp ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
