/**
 * Server Action for the public booking page (/book/<slug>). Customers don't
 * need an account: they pick a time and leave their name and email.
 *
 * Everything in the form can be tampered with, so it's all checked again
 * here, and `db.book()` re-checks the time against the opening hours and
 * current bookings before saving it.
 * Docs: https://nextjs.org/docs/app/getting-started/mutating-data
 *       https://nextjs.org/docs/app/guides/data-security
 */
"use server";

import { getIP } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import * as db from "@/lib/db";
import { isDate, lastBookableDate, todayIn } from "@/lib/time";

/** Reads a trimmed text field from the submitted form. */
function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

export async function bookAppointment(formData: FormData) {
  const business = await db.getBusinessBySlug(field(formData, "slug"));
  if (!business) redirect("/");
  const page = `/book/${business.slug}`;

  const serviceId = Number(formData.get("service"));
  const date = field(formData, "date");
  const start = new Date(field(formData, "start"));
  const name = field(formData, "name");
  const email = field(formData, "email");

  // Back to the same service and day, with an error code the page shows
  // as a fixed message (src/lib/auth-errors.ts).
  const retry = (error: string) =>
    `${page}?${new URLSearchParams({ service: String(serviceId), date, error })}`;

  // Only businesses with an active subscription take bookings.
  if (!business.subscribed) redirect(page);

  const today = todayIn(business.timezone);
  if (
    !Number.isSafeInteger(serviceId) ||
    !isDate(date) ||
    date < today ||
    Number.isNaN(start.getTime()) ||
    !name ||
    name.length > 100 ||
    // A light check: something@something. The business owner sees it.
    !/^[^\s@]+@[^\s@]+$/.test(email) ||
    email.length > 254
  ) {
    redirect(retry("invalid_booking"));
  }

  if (date > lastBookableDate(today)) redirect(retry("too_far_ahead"));

  /*
   * Limit attempts per visitor, so a script can't fill the calendar. The IP
   * address comes from the `x-forwarded-for` header, which Vercel sets itself
   * (visitors can't fake it there). Better Auth's helper reads it the same
   * way as for its sign-in limit.
   * Docs: https://vercel.com/docs/headers/request-headers#x-forwarded-for
   */
  const ip = getIP(await headers(), auth.options) ?? "unknown";
  if (!(await db.allowBookingAttempt(ip))) redirect(retry("too_many_bookings"));

  const result = await db.book(business.id, serviceId, date, start, name, email);
  if ("error" in result) redirect(retry(result.error));

  // Show the confirmation, which the page looks up by its random token.
  redirect(`${page}?${new URLSearchParams({ booked: result.token })}`);
}
