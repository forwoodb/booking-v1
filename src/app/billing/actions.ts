/**
 * Server Actions for the billing page: start a subscription, or manage one.
 *
 * Both send the browser to a page hosted by Stripe, so card details never
 * touch this app:
 * - Checkout, where the user pays for the plan.
 *   Docs: https://docs.stripe.com/payments/checkout
 * - The customer portal, where they change their card, see invoices or
 *   cancel. Turn it on once in the Stripe dashboard (Settings → Billing →
 *   Customer portal).
 *   Docs: https://docs.stripe.com/customer-management
 *
 * Better Auth's Stripe plugin creates both sessions and finds (or creates)
 * the user's Stripe customer.
 * Docs: https://www.better-auth.com/docs/plugins/stripe
 */
"use server";

import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth, getSession, PLAN } from "@/lib/auth";
import { getSubscription } from "@/lib/db";

/**
 * Checks the user is signed in (against the database, not the cookie
 * cache), asks Better Auth for a Stripe URL, and goes there. If Better Auth
 * refuses, goes back to /billing with the error's code, which the page shows
 * as a fixed message.
 *
 * `redirect` works by throwing, so it's called outside the try/catch.
 * Docs: https://nextjs.org/docs/app/api-reference/functions/redirect
 */
async function goToStripe(
  call: (h: Headers) => Promise<{ url?: string | null }>,
) {
  if (!(await getSession({ fresh: true }))) redirect("/sign-in?next=/billing");

  let url: string | null | undefined;
  let code = "unknown";
  try {
    ({ url } = await call(await headers()));
  } catch (e) {
    if (!isAPIError(e)) throw e;
    code = e.body?.code ?? code;
  }
  redirect(url ?? `/billing?error=${encodeURIComponent(code)}`);
}

/*
 * Start Stripe Checkout for the plan. After paying, Stripe returns to
 * Better Auth, which records the subscription and then opens /billing.
 * `disableRedirect` makes Better Auth return the URL instead of
 * redirecting, so we can redirect from here.
 * Docs: https://www.better-auth.com/docs/plugins/stripe#create-a-subscription
 *
 * Someone with a late payment goes to the customer portal to pay it instead.
 * Better Auth would let them start, and pay for, a second subscription.
 */
export async function subscribe() {
  const session = await getSession({ fresh: true });
  if (session && (await getSubscription(session.user.id))) return manageBilling();

  await goToStripe((h) =>
    auth.api.upgradeSubscription({
      body: {
        plan: PLAN,
        successUrl: "/billing",
        cancelUrl: "/billing",
        disableRedirect: true,
      },
      headers: h,
    }),
  );
}

/*
 * Open Stripe's customer portal. It returns to /billing when done.
 * Docs: https://www.better-auth.com/docs/plugins/stripe#billing-portal-sessions
 */
export async function manageBilling() {
  await goToStripe((h) =>
    auth.api.createBillingPortal({
      body: { returnUrl: "/billing", disableRedirect: true },
      headers: h,
    }),
  );
}
