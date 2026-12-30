/**
 * Better Auth server configuration.
 * Docs: https://www.better-auth.com/docs/installation
 *       https://www.better-auth.com/docs/integrations/next
 *
 * Better Auth reads `BETTER_AUTH_SECRET` (used to sign session cookies) and
 * `BETTER_AUTH_URL` (the app's base URL) from the environment. Google
 * sign-in uses `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Business
 * owners' subscriptions use `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and
 * `STRIPE_PRICE_ID`.
 */
import "server-only";

import { stripe } from "@better-auth/stripe";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { headers } from "next/headers";
import Stripe from "stripe";

import { pool, SUBSCRIPTION_TABLE } from "@/lib/db";
import { sendLinkEmail } from "@/lib/email";

/*
 * Stripe's server SDK, signed in with the secret key (`sk_test_…` while
 * testing). Never import this into a Client Component: `server-only` above
 * stops the build if anyone tries.
 * Docs: https://docs.stripe.com/api/authentication?lang=node
 */
export const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!);

/** The one paid plan. Its name is stored in the `booking_subscription` table. */
export const PLAN = "pro";

export const auth = betterAuth({
  /*
   * Store users and sessions in our Postgres database, through the same
   * pool as the rest of the app. The tables come from
   * migrations/001_better_auth.sql (see README).
   * Docs: https://www.better-auth.com/docs/adapters/postgresql
   */
  database: pool,

  /*
   * Sign in with an email and password. The email must be verified first,
   * and a forgotten password can be reset with an emailed link (valid for
   * an hour). A reset signs the user out everywhere, in case someone else
   * had the old password.
   * Docs: https://www.better-auth.com/docs/authentication/email-password
   */
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) =>
      sendLinkEmail(
        user.email,
        "Reset your password",
        "Use this link within an hour to choose a new password.",
        url,
      ),
  },

  /*
   * Email a verification link (valid for an hour) at sign-up, and again
   * whenever someone signs in before verifying, so a lost or expired link is
   * replaced by just signing in. Opening the link also signs them in.
   * Google accounts arrive already verified.
   * Docs: https://www.better-auth.com/docs/concepts/email#email-verification
   */
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) =>
      sendLinkEmail(
        user.email,
        "Verify your email",
        "Use this link within an hour to verify your email address.",
        url,
      ),
  },

  /*
   * Sign in with Google (OAuth). Create the credentials in Google Cloud
   * Console and add this "Authorized redirect URI":
   *   http://localhost:3000/api/auth/callback/google
   * (and the same path on your production domain).
   * Docs: https://www.better-auth.com/docs/authentication/google
   */
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },

  /*
   * Send sign-in errors that happen away from our forms (for example a
   * failed or cancelled Google sign-in) to our sign-in page, which shows the
   * `?error=` code, instead of Better Auth's built-in error page.
   * Docs: https://www.better-auth.com/docs/reference/options#onapierror
   */
  onAPIError: { errorURL: "/sign-in" },

  /*
   * Keep a signed copy of the session in a cookie for 5 minutes, so most
   * page views skip the session database query. That makes the dashboard
   * load faster (better Largest Contentful Paint).
   * Docs: https://www.better-auth.com/docs/concepts/session-management#cookie-cache
   */
  session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },

  /*
   * Count sign-in, sign-up and password-reset attempts in the database (the
   * `rateLimit` table). The default, memory, isn't shared: on Vercel each
   * server instance would keep its own count and allow extra attempts.
   * Rate limiting is on in production only (not in `next dev`).
   * Docs: https://www.better-auth.com/docs/concepts/rate-limit#storage
   */
  rateLimit: { storage: "database" },

  /*
   * `admin()` adds a `role` to each user ("user" by default, or "admin")
   * and admin-only APIs such as `listUsers`, which check the role on the
   * server.
   * Docs: https://www.better-auth.com/docs/plugins/admin
   *
   * `stripe()` adds subscriptions for business owners. It keeps a table of
   * them (one row per subscription, linked to the user by `referenceId`) and
   * a `stripeCustomerId` column on `user`. It also adds endpoints for
   * Checkout, the billing portal and the webhook
   * (/api/auth/stripe/webhook), where Stripe reports renewals and
   * cancellations. A Stripe customer is created the first time a user
   * subscribes, so users who never pay never reach Stripe.
   * Docs: https://www.better-auth.com/docs/plugins/stripe
   *       https://www.better-auth.com/docs/concepts/database#custom-table-names
   *
   * `nextCookies()` lets Server Actions set the session cookie when they call
   * `auth.api.signInEmail` and friends. Keep it last in the list.
   * Docs: https://www.better-auth.com/docs/integrations/next#server-action-cookies
   */
  plugins: [
    admin(),
    stripe({
      stripeClient,
      // Proves that webhook calls really come from Stripe.
      // Docs: https://docs.stripe.com/webhooks#verify-events
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
      subscription: {
        enabled: true,
        // `priceId` is a recurring Price from the Stripe dashboard.
        // Docs: https://docs.stripe.com/products-prices/how-products-and-prices-work
        plans: [{ name: PLAN, priceId: process.env.STRIPE_PRICE_ID! }],
      },
      schema: { subscription: { modelName: SUBSCRIPTION_TABLE } },
    }),
    nextCookies(),
  ],
});

/**
 * The signed-in user's session, or `null`. It reads the request's cookies,
 * so call it only at request time: inside <Suspense> or a Server Action.
 *
 * `fresh: true` skips the 5-minute cookie cache and checks the database, so
 * a user who was just deleted, banned or demoted is caught at once. Server
 * Actions that change data use it. Page views use the faster cached copy.
 * Docs: https://www.better-auth.com/docs/integrations/next#server-component
 *       https://www.better-auth.com/docs/concepts/session-management#cookie-cache
 */
export async function getSession({ fresh = false } = {}) {
  return auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: fresh },
  });
}

/**
 * Cancels a user's Stripe subscriptions at once (not at the end of the
 * period). Used when an admin deletes the user, or Stripe would keep
 * charging someone who no longer exists. A failure is logged, not thrown,
 * so it can't undo the delete.
 * Docs: https://docs.stripe.com/api/subscriptions/cancel
 *       https://docs.stripe.com/billing/subscriptions/overview#subscription-statuses
 */
export async function cancelSubscriptions(userId: string) {
  const { rows } = await pool.query<{ id: string }>(
    `SELECT "stripeSubscriptionId" AS id FROM ${SUBSCRIPTION_TABLE}
      WHERE "referenceId" = $1 AND "stripeSubscriptionId" IS NOT NULL
        AND status NOT IN ('canceled', 'incomplete_expired')`,
    [userId],
  );
  await Promise.all(
    rows.map(({ id }) =>
      stripeClient.subscriptions
        .cancel(id)
        .catch((error) => console.error("Stripe cancel failed:", id, error)),
    ),
  );
}
