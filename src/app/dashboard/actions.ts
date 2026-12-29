/**
 * Server Actions for the dashboard: set up the business, manage its
 * services, and cancel appointments.
 *
 * `"use server"` makes each export a function that forms call with a POST
 * request and that runs only on the server. Plain HTML forms submit them, so
 * they work even before JavaScript loads.
 * Docs: https://nextjs.org/docs/app/getting-started/mutating-data
 *
 * A Server Action is a public endpoint: anyone can POST any data to it. So
 * each one first checks that the user is signed in (against the database,
 * not the cookie cache), then checks its input, and the queries only touch
 * that user's own business.
 * Docs: https://nextjs.org/docs/app/guides/data-security
 */
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth";
import { authErrorMessage } from "@/lib/auth-errors";
import * as db from "@/lib/db";
import { TIME_ZONES } from "@/lib/time";

/** Longest name allowed. The inputs' `maxLength` uses the same limit. */
const NAME_MAX = 100;

/** Reads a trimmed text field from the submitted form. */
function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

/** Reads a trimmed, non-empty name of at most NAME_MAX characters, or null. */
function readName(formData: FormData) {
  const name = field(formData, "name");
  return name && name.length <= NAME_MAX ? name : null;
}

/** Reads a whole number between min and max, or null. */
function readInt(formData: FormData, name: string, min: number, max: number) {
  const n = Number(formData.get(name));
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

/** Reads an `HH:MM` time from an <input type="time">, or null. */
function readTime(formData: FormData, name: string) {
  const time = field(formData, name);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null;
}

/**
 * The signed-in user's id, checked against the database (not the cookie
 * cache), so deleted or banned users can't make changes. Anyone else is
 * sent to the sign-in page.
 */
async function requireUserId() {
  const session = await getSession({ fresh: true });
  if (!session) redirect("/sign-in?next=/dashboard");
  return session.user.id;
}

/*
 * After each change, `revalidatePath` refreshes /dashboard so it shows the
 * new data.
 * Docs: https://nextjs.org/docs/app/api-reference/functions/revalidatePath
 */

/**
 * What `saveBusiness` sends back to the form (see src/components/BusinessForm.tsx).
 * After a failed save: a fixed message, the names of the fields to
 * highlight, and the values as typed, so nothing has to be typed again.
 * After a successful save: empty, so the form shows the saved business.
 * Docs: https://nextjs.org/docs/app/guides/forms#validation-errors
 */
export type BusinessFormState = {
  message?: string;
  invalid?: string[];
  values?: {
    name: string;
    slug: string;
    timezone: string;
    opens: string;
    closes: string;
    days: number[];
  };
};

/**
 * Creates or updates the user's business (name, link, hours).
 * Called through `useActionState`, which passes the previous state first.
 */
export async function saveBusiness(
  _previous: BusinessFormState,
  formData: FormData,
): Promise<BusinessFormState> {
  const userId = await requireUserId();

  // The values as typed, to send back if something is wrong.
  const values = {
    name: field(formData, "name"),
    // The public link, /book/<slug>: lowercase letters, digits and dashes.
    slug: field(formData, "slug").toLowerCase(),
    timezone: field(formData, "timezone"),
    opens: field(formData, "opens"),
    closes: field(formData, "closes"),
    // Checked days, as ISO weekday numbers 1–7, without duplicates.
    days: [...new Set(formData.getAll("days").map(Number))].filter(
      (d) => Number.isInteger(d) && d >= 1 && d <= 7,
    ),
  };

  // Check each field, and collect the names of the ones that are wrong.
  const name = readName(formData);
  const opens = readTime(formData, "opens");
  const closes = readTime(formData, "closes");
  const invalid = [
    !name && "name",
    !/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(values.slug) && "slug",
    !TIME_ZONES.includes(values.timezone) && "timezone",
    !opens && "opens",
    // "HH:MM" strings compare in time order.
    (!closes || (opens && closes <= opens)) && "closes",
    values.days.length === 0 && "days",
  ].filter((f): f is string => Boolean(f));

  if (invalid.length > 0 || !name || !opens || !closes) {
    return { message: authErrorMessage("invalid_business"), invalid, values };
  }

  const saved = await db.saveBusiness(userId, { ...values, name, opens, closes });
  if (!saved) {
    return { message: authErrorMessage("slug_taken"), invalid: ["slug"], values };
  }
  revalidatePath("/dashboard");
  return {};
}

/** Adds a service, e.g. "Haircut, 30 minutes". */
export async function addService(formData: FormData) {
  const userId = await requireUserId();
  const name = readName(formData);
  const minutes = readInt(formData, "minutes", 5, 480);
  if (!name || !minutes) return;
  await db.createService(userId, name, minutes);
  revalidatePath("/dashboard");
}

/** Deletes a service, along with its appointments. */
export async function deleteService(formData: FormData) {
  const userId = await requireUserId();
  const id = readInt(formData, "id", 1, Number.MAX_SAFE_INTEGER);
  if (!id) return;
  await db.deleteService(userId, id);
  revalidatePath("/dashboard");
}

/** Cancels an appointment, which frees its time for others to book. */
export async function cancelAppointment(formData: FormData) {
  const userId = await requireUserId();
  const id = readInt(formData, "id", 1, Number.MAX_SAFE_INTEGER);
  if (!id) return;
  await db.cancelAppointment(userId, id);
  revalidatePath("/dashboard");
}
