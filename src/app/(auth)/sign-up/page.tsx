/**
 * Sign up page ("/sign-up").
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
import { SignedOut } from "@/components/SignedOut";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create an account.",
};

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Sign up</h1>
      <AuthForm mode="sign-up" searchParams={searchParams} />
      {/* Below the form, so the message appearing doesn't move the form. */}
      <Suspense>
        <FormError searchParams={searchParams} />
      </Suspense>
      <GoogleButton searchParams={searchParams} />
      {/* Hidden from visitors who are already signed in. */}
      <Suspense>
        <SignedOut>
          <p className="muted mt-6">
            Already have an account?{" "}
            <Link href="/sign-in" className="underline">
              Sign in
            </Link>
          </p>
        </SignedOut>
      </Suspense>
    </>
  );
}
