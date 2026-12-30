/**
 * The public booking page's content, in two steps, with no client JavaScript:
 *
 * 1. Pick a service and a day. This form uses GET, so it just reloads the
 *    page with `?service=…&date=…` in the URL.
 * 2. Pick one of the free times shown, enter a name and email, and Book.
 *    This form posts to the `bookAppointment` Server Action.
 *
 * It reads the URL and the database, so the page wraps it in <Suspense>.
 * Docs: https://nextjs.org/docs/app/guides/forms
 *       https://developer.mozilla.org/docs/Web/HTML/Element/form#method
 */
import { notFound } from "next/navigation";

import { bookAppointment } from "@/app/book/actions";
import { FormError } from "@/components/FormError";
import * as db from "@/lib/db";
import {
  formatDateTime,
  formatTime,
  isDate,
  lastBookableDate,
  todayIn,
  WEEKDAYS,
} from "@/lib/time";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function BookingPanel({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  // Unknown link: show the 404 page.
  // Docs: https://nextjs.org/docs/app/api-reference/functions/not-found
  const business = await db.getBusinessBySlug(slug);
  if (!business) notFound();
  const tz = business.timezone;

  // Don't offer anything while the booking page is off (no subscription).
  const services = business.subscribed ? await db.getServices(business.id) : [];
  const service = services.find((s) => String(s.id) === query.service);

  // The chosen day, if it's valid and can be booked (not in the past or too
  // far ahead), else today (`YYYY-MM-DD` strings compare in date order).
  const today = todayIn(tz);
  const lastDate = lastBookableDate(today);
  const date =
    isDate(query.date) && query.date >= today && query.date <= lastDate
      ? query.date
      : today;

  // Free times are only looked up once a service is chosen.
  const slots = service ? await db.getFreeSlots(business.id, service.id, date) : [];

  // Just booked: `?booked=<token>` (see src/app/book/actions.ts). Null unless
  // it's a real appointment, so the message can't be faked.
  const booked =
    typeof query.booked === "string"
      ? await db.getBookedAppointment(business.id, query.booked)
      : null;

  const hours = `${business.days.map((d) => WEEKDAYS[d - 1]).join(", ")} · ${business.opens.slice(0, 5)}–${business.closes.slice(0, 5)} (${tz})`;

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{business.name}</h1>
      <p className="muted mt-2">{hours}</p>

      {/* Confirmation. `role="status"` makes screen readers announce it.
          Docs: https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Roles/status_role */}
      {booked && (
        <p
          role="status"
          className="mt-6 rounded-lg border border-green-700 p-4 dark:border-green-400"
        >
          You’re booked: <strong>{booked.service}</strong> on{" "}
          <strong>{formatDateTime(booked.starts_at, tz)}</strong>. See you then!
        </p>
      )}

      <FormError searchParams={searchParams} />

      {/* Closed until the owner subscribes, or with nothing to book yet. */}
      {!business.subscribed || services.length === 0 ? (
        <p className="mt-6">This business isn’t taking online bookings right now.</p>
      ) : (
        <>
          {/* Step 1. No `action`: a GET form reloads this page with the
              fields in the URL. */}
          <form className="mt-6 flex flex-wrap items-end gap-2">
            <label className="grid gap-1">
              Service
              <select name="service" defaultValue={service?.id} className="input">
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.minutes} min)
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              Day
              <input
                name="date"
                type="date"
                required
                min={today}
                max={lastDate}
                defaultValue={date}
                className="input"
              />
            </label>
            <button type="submit" className="btn btn-secondary">
              Show times
            </button>
          </form>

          {/* Step 2. */}
          {service && (
            <section className="mt-8">
              <h2 className="text-xl font-bold">Free times</h2>
              {slots.length === 0 ? (
                <p className="muted mt-2">No free times on this day. Try another day.</p>
              ) : (
                <form action={bookAppointment} className="mt-2 grid gap-4">
                  <input type="hidden" name="slug" value={business.slug} />
                  <input type="hidden" name="service" value={service.id} />
                  <input type="hidden" name="date" value={date} />

                  <fieldset>
                    <legend className="sr-only">Pick a time</legend>
                    <div className="flex flex-wrap gap-2">
                      {slots.map((slot, i) => (
                        // Radio buttons styled as chips; `has-checked:`
                        // highlights the chosen one, and
                        // `has-focus-visible:` shows the keyboard focus ring.
                        // Docs: https://tailwindcss.com/docs/hover-focus-and-other-states#styling-based-on-descendants
                        <label
                          key={slot.toISOString()}
                          className="btn btn-secondary has-checked:bg-blue-700 has-checked:text-white dark:has-checked:bg-blue-400 dark:has-checked:text-slate-950 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-700 dark:has-focus-visible:outline-blue-300"
                        >
                          <input
                            type="radio"
                            name="start"
                            value={slot.toISOString()}
                            required
                            defaultChecked={i === 0}
                            className="sr-only"
                          />
                          {formatTime(slot, tz)}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <label className="grid gap-1">
                    Your name
                    <input name="name" required maxLength={100} autoComplete="name" className="input" />
                  </label>
                  <label className="grid gap-1">
                    Your email
                    <input
                      name="email"
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      className="input"
                    />
                  </label>
                  <button type="submit" className="btn btn-primary justify-self-start">
                    Book
                  </button>
                </form>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
