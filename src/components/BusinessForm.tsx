/**
 * The business settings form: name, public booking link, time zone and
 * opening hours. Used both to set the business up and to edit it later.
 *
 * A Client Component, because it shows what the server action sends back
 * through React's `useActionState`. If a save fails, it shows the message,
 * keeps everything as typed, and highlights the fields to fix. The browser
 * checks the fields first (`required`, `pattern`…) and the action checks
 * them again on the server.
 * Docs: https://nextjs.org/docs/app/guides/forms#validation-errors
 *       https://react.dev/reference/react/useActionState
 *       https://developer.mozilla.org/docs/Learn/Forms/Form_validation
 */
"use client";

import { useActionState } from "react";

import { saveBusiness, type BusinessFormState } from "@/app/dashboard/actions";
import type { Business } from "@/lib/db";
import { WEEKDAYS } from "@/lib/time";

/** Starting values for a new business: weekdays, 9 to 5. */
const DEFAULTS = {
  name: "",
  slug: "",
  timezone: "UTC",
  opens: "09:00",
  closes: "17:00",
  days: [1, 2, 3, 4, 5],
};

type Props = {
  business: Business | null;
  /** Passed from the server: the browser's own list can differ from it. */
  timeZones: string[];
};

export function BusinessForm({ business, timeZones }: Props) {
  const [state, formAction, pending] = useActionState<BusinessFormState, FormData>(
    saveBusiness,
    {},
  );

  /*
   * The values to show: as typed after a failed save, else the saved
   * business, else the defaults. Postgres returns times as "HH:MM:SS";
   * <input type="time"> wants "HH:MM".
   */
  const b =
    state.values ??
    (business
      ? { ...business, opens: business.opens.slice(0, 5), closes: business.closes.slice(0, 5) }
      : DEFAULTS);

  /*
   * Props for a field: `aria-invalid` tells screen readers it needs fixing
   * (and the .input style turns it red, see globals.css), and
   * `aria-describedby` points them to the message.
   * Docs: https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Attributes/aria-invalid
   */
  const isInvalid = (name: string) => state.invalid?.includes(name) ?? false;
  const invalid = (name: string) =>
    isInvalid(name) ? { "aria-invalid": true, "aria-describedby": "business-error" } : {};

  return (
    // The key re-creates the inputs whenever the values to show change
    // (after a save or a failed save), since `defaultValue` applies only
    // when an input is created.
    <form key={JSON.stringify(b)} action={formAction} className="mt-4 grid gap-4">
      {/* `role="alert"` makes screen readers announce the message. */}
      {state.message && (
        <p id="business-error" role="alert" className="text-red-700 dark:text-red-300">
          {state.message}
        </p>
      )}

      <label className="grid gap-1">
        Business name
        <input
          name="name"
          required
          maxLength={100}
          defaultValue={b.name}
          className="input"
          {...invalid("name")}
        />
      </label>

      <label className="grid gap-1">
        Booking link
        <span className="flex items-center gap-1">
          <span className="muted">/book/</span>
          <input
            name="slug"
            required
            // Same rule as the server: 3–40 lowercase letters, digits or
            // dashes, not starting or ending with a dash.
            pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]"
            title="3–40 lowercase letters, numbers or dashes"
            defaultValue={b.slug}
            className="input"
            {...invalid("slug")}
          />
        </span>
      </label>

      <label className="grid gap-1">
        Time zone
        <select name="timezone" defaultValue={b.timezone} className="input" {...invalid("timezone")}>
          {timeZones.map((tz) => (
            <option key={tz}>{tz}</option>
          ))}
        </select>
      </label>

      <div className="flex gap-4">
        <label className="grid gap-1">
          Opens
          <input
            name="opens"
            type="time"
            required
            defaultValue={b.opens}
            className="input"
            {...invalid("opens")}
          />
        </label>
        <label className="grid gap-1">
          Closes
          <input
            name="closes"
            type="time"
            required
            defaultValue={b.closes}
            className="input"
            {...invalid("closes")}
          />
        </label>
      </div>

      {/* A fieldset + legend names the group of checkboxes for screen readers.
          It gets a red outline when no day is checked.
          Docs: https://developer.mozilla.org/docs/Web/HTML/Element/fieldset */}
      <fieldset
        aria-describedby={isInvalid("days") ? "business-error" : undefined}
        className={
          isInvalid("days")
            ? "rounded-lg border border-red-700 p-2 dark:border-red-400"
            : undefined
        }
      >
        <legend>Open on</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {WEEKDAYS.map((day, i) => (
            <label key={day} className="flex min-h-10 items-center gap-1">
              <input
                type="checkbox"
                name="days"
                value={i + 1}
                defaultChecked={b.days.includes(i + 1)}
              />
              {day}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Disabled while saving, so it can't be submitted twice. */}
      <button type="submit" disabled={pending} className="btn btn-primary justify-self-start">
        {business ? "Save settings" : "Create business"}
      </button>
    </form>
  );
}
