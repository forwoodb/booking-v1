/**
 * Upcoming appointments for the business owner, soonest first, each with a
 * Cancel button. Times are shown in the business's time zone.
 *
 * A Server Component: it runs on the server and sends plain HTML.
 * Docs: https://nextjs.org/docs/app/getting-started/server-and-client-components
 */
import { cancelAppointment } from "@/app/dashboard/actions";
import { DeleteButton } from "@/components/DeleteButton";
import type { Appointment } from "@/lib/db";
import { formatDateTime } from "@/lib/time";

type Props = { appointments: Appointment[]; timeZone: string };

export function AppointmentsList({ appointments, timeZone }: Props) {
  if (appointments.length === 0) {
    return <p className="muted mt-2">No upcoming appointments yet.</p>;
  }

  return (
    <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
      {appointments.map((a) => {
        const formId = `appointment-${a.id}`;
        const when = formatDateTime(a.starts_at, timeZone);
        return (
          <li key={a.id} className="flex items-center justify-between gap-2 py-2">
            <form id={formId}>
              <input type="hidden" name="id" value={a.id} />
            </form>
            <div>
              <p className="font-semibold">
                {when} · {a.service}
              </p>
              <p className="muted">
                {a.customer_name} ·{" "}
                <a href={`mailto:${a.customer_email}`} className="underline">
                  {a.customer_email}
                </a>
              </p>
            </div>
            <DeleteButton
              formId={formId}
              action={cancelAppointment}
              message={`Cancel ${a.customer_name}’s appointment on ${when}?`}
              label="Cancel"
            />
          </li>
        );
      })}
    </ul>
  );
}
