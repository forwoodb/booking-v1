/**
 * The signed-in user's plan, with a button to subscribe (free users) or to
 * manage billing (subscribers).
 *
 * An async Server Component: it reads the subscription on the server and
 * sends plain HTML. The buttons are small forms that post to Server
 * Actions, so no client JavaScript is needed.
 * Docs: https://nextjs.org/docs/app/getting-started/server-and-client-components
 *       https://nextjs.org/docs/app/guides/forms
 */
import { redirect } from "next/navigation";

import { manageBilling, subscribe } from "@/app/billing/actions";
import { PaymentNotice } from "@/components/PaymentNotice";
import { getSession } from "@/lib/auth";
import { getSubscription } from "@/lib/db";

export async function BillingStatus() {
  // Protect the page, as the dashboard does (src/components/Dashboard.tsx).
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/billing");

  /*
   * Read from the `booking_subscription` table, which the Stripe webhook
   * keeps up to date.
   */
  const subscription = await getSubscription(session.user.id);
  const isPaid = ["active", "trialing"].includes(subscription?.status ?? "");

  /*
   * A cancelled subscription stays active until it ends. Stripe can mark
   * that in two ways: `cancelAt` (a set end date, which the customer portal
   * now uses) or the older `cancelAtPeriodEnd` flag (ends at `periodEnd`).
   * Docs: https://docs.stripe.com/billing/subscriptions/cancel#cancel-at-a-specific-date
   *       https://docs.stripe.com/api/subscriptions/object#subscription_object-cancel_at
   */
  const ending = Boolean(
    subscription?.cancelAt || subscription?.cancelAtPeriodEnd,
  );
  const date = (subscription?.cancelAt ?? subscription?.periodEnd)
    ?.toLocaleDateString("en", { dateStyle: "long" });

  return subscription ? (
    <>
      {isPaid ? (
        <p className="mt-6">
          You’re on the <strong>Pro</strong> plan.{" "}
          {date &&
            (ending ? `It ends on ${date}.` : `It renews on ${date}.`)}
        </p>
      ) : (
        <PaymentNotice subscription={subscription} />
      )}
      <form action={manageBilling} className="mt-4">
        <button type="submit" className="btn btn-secondary">
          Manage billing
        </button>
      </form>
    </>
  ) : (
    <>
      <p className="mt-6">
        You’re on the free plan. Subscribe to Pro to turn on your booking page.
      </p>
      <form action={subscribe} className="mt-4">
        <button type="submit" className="btn btn-primary">
          Subscribe to Pro
        </button>
      </form>
    </>
  );
}
