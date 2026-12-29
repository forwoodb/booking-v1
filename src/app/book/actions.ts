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

import { redirect } from "next/navigation";

import * as db from "@/lib/db";
import { isDate } from "@/lib/time";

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

  if (
    !Number.isSafeInteger(serviceId) ||
    !isDate(date) ||
    Number.isNaN(start.getTime()) ||
    !name ||
    name.length > 100 ||
    // A light check: something@something. The business owner sees it.
    !/^[^\s@]+@[^\s@]+$/.test(email) ||
    email.length > 254
  ) {
    redirect(retry("invalid_booking"));
  }

  const booked = await db.book(business.id, serviceId, date, start, name, email);
  if (!booked) redirect(retry("slot_taken"));

  // Show the confirmation. The page shows the time from `booked`, parsed as
  // a date, and the service's name from the database.
  redirect(
    `${page}?${new URLSearchParams({ service: String(serviceId), booked: start.toISOString() })}`,
  );
}
