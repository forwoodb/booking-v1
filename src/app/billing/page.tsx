/**
 * Billing page ("/billing"): business owners subscribe to the Pro plan, or
 * manage it. An active subscription turns on their public booking page.
 * Signed-in users only.
 *
 * The heading is static and sent instantly. The plan needs the session and
 * live data, so it streams in at request time inside <Suspense>.
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 */
import type { Metadata } from "next";
import { Suspense } from "react";

import { BillingStatus } from "@/components/BillingStatus";
import { FormError } from "@/components/FormError";

export const metadata: Metadata = {
  title: "Billing",
  description: "Your plan and payments.",
};

export default function BillingPage({ searchParams }: PageProps<"/billing">) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Billing</h1>
      <p className="muted mt-2">Payments are handled securely by Stripe.</p>
      {/* Shows a message if opening Stripe failed. */}
      <Suspense>
        <FormError searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="muted mt-6">Loading…</p>}>
        <BillingStatus />
      </Suspense>
    </>
  );
}
