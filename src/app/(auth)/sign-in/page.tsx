/**
 * Sign in page ("/sign-in").
 *
 * The heading and form are static and prerendered at build time. Only the
 * error message reads the URL, so only it waits for the request, inside
 * <Suspense> (an empty fallback, since nothing shows until there's an error).
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthForm } from "@/components/AuthForm";
import { FormError } from "@/components/FormError";
import { GoogleButton } from "@/components/GoogleButton";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your account.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
      <AuthForm mode="sign-in" searchParams={searchParams} />
      {/* Below the form, so the message appearing doesn't move the form. */}
      <Suspense>
        <FormError searchParams={searchParams} />
      </Suspense>
      <p className="mt-4">
        <Link href="/forgot-password" className="underline">
          Forgot your password?
        </Link>
      </p>
      <GoogleButton searchParams={searchParams} />
      <p className="muted mt-6">
        Don’t have an account?{" "}
        <Link href="/sign-up" className="underline">
          Sign up
        </Link>
      </p>
    </>
  );
}
