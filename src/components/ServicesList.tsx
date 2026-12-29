/**
 * The business's services (e.g. "Haircut, 30 min"), each with a Delete
 * button, and a form to add one. Customers choose from these when booking.
 *
 * A Server Component: the forms post straight to Server Actions, so only
 * the small Delete button (for its confirmation dialog) runs in the browser.
 * Docs: https://nextjs.org/docs/app/getting-started/server-and-client-components
 */
import { addService, deleteService } from "@/app/dashboard/actions";
import { DeleteButton } from "@/components/DeleteButton";
import type { Service } from "@/lib/db";

export function ServicesList({ services }: { services: Service[] }) {
  return (
    <>
      {services.length === 0 ? (
        <p className="muted mt-2">Add a service so customers can book it.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
          {services.map((service) => {
            const formId = `service-${service.id}`;
            return (
              <li key={service.id} className="flex items-center justify-between gap-2 py-2">
                {/* Holds the hidden id that the Delete button sends. */}
                <form id={formId}>
                  <input type="hidden" name="id" value={service.id} />
                </form>
                <span>
                  {service.name} <span className="muted">· {service.minutes} min</span>
                </span>
                <DeleteButton
                  formId={formId}
                  action={deleteService}
                  message={`Delete “${service.name}”? This also cancels its appointments.`}
                />
              </li>
            );
          })}
        </ul>
      )}

      <form action={addService} className="mt-4 flex flex-wrap items-end gap-2">
        <label className="grid flex-1 gap-1">
          Service
          <input name="name" required maxLength={100} placeholder="Haircut" className="input" />
        </label>
        <label className="grid w-28 gap-1">
          Minutes
          <input
            name="minutes"
            type="number"
            required
            min={5}
            max={480}
            step={5}
            defaultValue={30}
            className="input"
          />
        </label>
        <button type="submit" className="btn btn-primary">
          Add
        </button>
      </form>
    </>
  );
}
