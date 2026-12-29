/**
 * Forgot password page ("/forgot-password"): emails a link for choosing a
 * new password. Static, except the message, which reads the URL.
 * Docs: https://www.better-auth.com/docs/authentication/email-password#request-password-reset
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { requestPasswordReset } from "@/app/(auth)/actions";
import { FormError } from "@/components/FormError";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Get a link to choose a new password.",
};

export default function ForgotPasswordPage({
  searchParams,
}: PageProps<"/forgot-password">) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Forgot password</h1>
      <p className="muted mt-2">
        Enter your email and we’ll send you a link to choose a new password.
      </p>
      <form action={requestPasswordReset} className="mt-6 grid gap-4">
        <label className="grid gap-1">
          Email
          <input name="email" type="email" required autoComplete="email" className="input" />
        </label>
        <button type="submit" className="btn btn-primary justify-self-start">
          Send link
        </button>
      </form>
      <Suspense>
        <FormError searchParams={searchParams} />
      </Suspense>
      <p className="mt-6">
        <Link href="/sign-in" className="underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
