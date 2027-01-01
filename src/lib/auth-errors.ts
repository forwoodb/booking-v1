/**
 * The only messages the sign-in, sign-up, admin, dashboard,
 * billing and booking pages will ever show.
 *
 * Errors reach those pages as a code in the URL (`?error=…`), either from
 * our own Server Actions or from Better Auth after a Google sign-in. Showing
 * the URL's text directly would let anyone craft a link with a fake message
 * ("Your account is locked, call…"). So we look the code up here, and show a
 * generic message for anything unknown.
 *
 * Most codes come from Better Auth:
 * Docs: https://www.better-auth.com/docs/reference/errors
 */
const MESSAGES: Record<string, string> = {
  // Email and password (our Server Actions). Also used on the admin page,
  // e.g. when changing a user's email to one that's already taken.
  invalid_email_or_password: "Incorrect email or password.",
  invalid_email: "Please enter a valid email address.",
  password_too_short: "Your password must be at least 8 characters.",
  password_too_long: "Your password must be 128 characters or fewer.",
  user_already_exists: "An account with this email already exists.",
  user_already_exists_use_another_email:
    "An account with this email already exists.",
  email_not_verified:
    "Please verify your email address first. We’ve just emailed you a new link.",
  banned_user: "This account has been suspended.",
  too_many_requests: "Too many attempts. Please wait a few seconds and try again.",

  // Emailed links: verifying an address, or resetting a password.
  token_expired: "That link has expired. Sign in and we’ll email you a new one.",
  invalid_token: "That link is invalid or has expired. Please get a new one.",

  // Admin page (Better Auth's admin plugin).
  you_cannot_remove_yourself: "You can't delete your own account here.",
  user_not_found: "That user no longer exists.",
  you_are_not_allowed_to_update_users: "You don't have permission to do that.",
  you_are_not_allowed_to_delete_users: "You don't have permission to do that.",

  subscription_cancel_failed:
    "We couldn’t cancel this user’s subscription in Stripe, so they weren’t deleted. Please try again.",

  // Dashboard and booking page (our own Server Actions).
  invalid_business: "Please fix the highlighted fields.",
  slug_taken: "That booking link is already taken. Please choose another.",
  invalid_booking: "Please choose a time and enter your name and email.",
  slot_taken: "Sorry, that time was just booked. Please choose another.",
  too_far_ahead: "Please choose a day within the next 90 days.",
  too_many_appointments:
    "This email already has 3 upcoming appointments here, which is the most allowed.",
  too_many_bookings: "Too many booking attempts. Please try again in 10 minutes.",

  // Billing page (Better Auth's Stripe plugin).
  already_subscribed_plan: "You’re already subscribed to this plan.",
  customer_not_found: "You don’t have any billing details yet.",
  unable_to_create_customer: "We couldn’t reach Stripe. Please try again.",
  unable_to_create_billing_portal:
    "We couldn’t open the billing portal. Please try again.",
  subscription_plan_not_found: "That plan isn’t available.",

  // Google sign-in (Better Auth's OAuth callback).
  access_denied: "Google sign-in was cancelled.",
  account_not_linked:
    "This email already has a password account. Sign in with your email and password instead.",
  banned: "This account has been suspended.",
  email_not_found: "Your Google account didn't share an email address.",
  state_mismatch: "Your sign-in session expired. Please try again.",
  state_not_found: "Your sign-in session expired. Please try again.",
};

/** Good news, shown for a `?notice=` code in the URL. */
const NOTICES: Record<string, string> = {
  // These two say the same whether or not the account exists, so they can't
  // be used to find out who has one.
  verify_email:
    "Check your email for a link to verify your address. No email? You may already have an account: try signing in or resetting your password.",
  reset_sent:
    "If that email has an account, we’ve sent it a link to choose a new password.",
  password_reset: "Your password has been changed. Please sign in.",
};

const FALLBACK = "Something went wrong. Please try again.";

/** The message for an error code, or a generic message for unknown codes. */
export function authErrorMessage(code: string) {
  // `Object.hasOwn` ignores inherited keys such as "constructor".
  const key = code.toLowerCase();
  return Object.hasOwn(MESSAGES, key) ? MESSAGES[key] : FALLBACK;
}

/** The message for a notice code, or null for unknown codes. */
export function noticeMessage(code: string) {
  return Object.hasOwn(NOTICES, code) ? NOTICES[code] : null;
}
