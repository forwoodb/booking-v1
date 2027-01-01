/**
 * Talks to Stripe about business owners' subscriptions. Better Auth's Stripe
 * plugin (see src/lib/auth.ts) does most of the work. This file covers what
 * it doesn't: failed webhooks, and cancelling when a user is deleted.
 */
import "server-only";

import { APIError } from "better-auth/api";
import Stripe from "stripe";

import { pool, SUBSCRIPTION_TABLE } from "@/lib/db";

/*
 * Stripe's server SDK, signed in with the secret key (`sk_test_…` while
 * testing). Never import this into a Client Component: `server-only` above
 * stops the build if anyone tries.
 * Docs: https://docs.stripe.com/api/authentication?lang=node
 */
export const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

/** Stripe's times are in seconds; JavaScript's are in milliseconds. */
const toDate = (seconds: number | null) =>
  seconds === null ? null : new Date(seconds * 1000);

/**
 * Copies a subscription's current state from Stripe to our database. Better
 * Auth calls this after handling each webhook event itself.
 *
 * It's needed because the plugin only logs its own errors and still answers
 * "200 OK", so Stripe thinks the update was saved. An error thrown here makes
 * the answer a 400 instead, and Stripe sends the event again later.
 * Docs: https://docs.stripe.com/webhooks#retries
 *
 * Events can also arrive late or out of order, so this asks Stripe for the
 * latest state rather than trusting the one in the event.
 * Docs: https://docs.stripe.com/webhooks#event-ordering
 */
export async function syncSubscription(event: Stripe.Event) {
  let id: string | undefined;
  switch (event.type) {
    case "checkout.session.completed": {
      const { subscription } = event.data.object;
      id = typeof subscription === "string" ? subscription : subscription?.id;
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      id = event.data.object.id;
  }
  if (!id) return;

  const sub = await stripeClient.subscriptions.retrieve(id);
  // The plan has one price, so the subscription has one item.
  const item = sub.items.data[0];

  // Checkout puts our row's id in the metadata, which finds the row before
  // it has a Stripe id.
  const { rowCount } = await pool.query(
    `UPDATE ${SUBSCRIPTION_TABLE} SET
       "stripeSubscriptionId" = $1, status = $3,
       "periodStart" = $4, "periodEnd" = $5,
       "cancelAtPeriodEnd" = $6, "cancelAt" = $7,
       "canceledAt" = $8, "endedAt" = $9
     WHERE "stripeSubscriptionId" = $1 OR id = $2`,
    [
      sub.id,
      sub.metadata.subscriptionId ?? null,
      sub.status,
      toDate(item.current_period_start),
      toDate(item.current_period_end),
      sub.cancel_at_period_end,
      toDate(sub.cancel_at),
      toDate(sub.canceled_at),
      toDate(sub.ended_at),
    ],
  );
  if (rowCount) return;

  /*
   * Nothing to update. That's fine if it isn't ours: the Stripe account may
   * serve other apps, or another copy of this one. But if it's our plan and
   * the customer is one of our users, the plugin failed to save it.
   */
  const { rowCount: isOurs } = await pool.query(
    `SELECT 1 FROM "user" WHERE "stripeCustomerId" = $1`,
    [typeof sub.customer === "string" ? sub.customer : sub.customer.id],
  );
  if (isOurs && item.price.id === process.env.STRIPE_PRICE_ID) {
    throw new Error(`Subscription ${sub.id} is missing from the database`);
  }
}

/**
 * Cancels a user's Stripe subscriptions at once (not at the end of the
 * period). Better Auth calls this before deleting a user. If Stripe can't
 * cancel one, the error thrown here stops the delete, so nobody is left
 * paying for an account that no longer exists. The admin can try again.
 * Docs: https://docs.stripe.com/api/subscriptions/cancel
 */
export async function cancelSubscriptions(userId: string) {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT "stripeSubscriptionId" AS id FROM ${SUBSCRIPTION_TABLE}
      WHERE "referenceId" = $1 AND "stripeSubscriptionId" IS NOT NULL
        AND status NOT IN ('canceled', 'incomplete_expired')`,
    [userId],
  );
  for (const { id } of rows) {
    try {
      await stripeClient.subscriptions.cancel(id);
    } catch (error) {
      // "resource_missing" means it's already cancelled, which is fine.
      // Docs: https://docs.stripe.com/error-codes#resource-missing
      if (error instanceof Stripe.errors.StripeError && error.code === "resource_missing") {
        continue;
      }
      console.error("Stripe cancel failed:", id, error);
      // The code picks the message in src/lib/auth-errors.ts.
      throw new APIError("BAD_GATEWAY", { code: "SUBSCRIPTION_CANCEL_FAILED" });
    }
  }
}
