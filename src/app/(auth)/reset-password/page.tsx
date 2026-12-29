/**
 * Reset password page ("/reset-password"), opened from the emailed link.
 * Better Auth checks the link first, then sends the visitor here with
 * `?token=…`, or with `?error=…` if the link is invalid or has expired.
 * Docs: https://www.better-auth.com/docs/authentication/email-password#request-password-reset
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { FormError } from "@/components/FormError";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password.",
};

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Reset password</h1>
      <Suspense>
        <ResetPasswordForm searchParams={searchParams} />
        <FormError searchParams={searchParams} />
      </Suspense>
      <p className="mt-6">
        <Link href="/forgot-password" className="underline">
          Get a new link
        </Link>
      </p>
    </>
  );
}
