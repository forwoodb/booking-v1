/**
 * The dashboard's live content: for a new user, the form to set up their
 * business; afterwards, its booking link, upcoming appointments, services
 * and settings.
 *
 * It reads the session and the database, which need the request, so the
 * page wraps it in <Suspense> and the page's heading stays in the instant
 * static shell.
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 */
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppointmentsList } from "@/components/AppointmentsList";
import { BusinessForm } from "@/components/BusinessForm";
import { PaymentNotice } from "@/components/PaymentNotice";
import { ServicesList } from "@/components/ServicesList";
import { SignOutButton } from "@/components/SignOutButton";
import { getSession } from "@/lib/auth";
import * as db from "@/lib/db";
import { TIME_ZONES } from "@/lib/time";

export async function Dashboard() {
  /*
   * The proxy (src/proxy.ts) already sent visitors without a session cookie
   * to sign-in. This is the real check: the cookie might be stale.
   */
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/dashboard");
  const { user } = session;

  const business = await db.getBusinessByOwner(user.id);

  // Load these at the same time rather than one after the other.
  const [appointments, services, subscription] = business
    ? await Promise.all([
        db.getUpcomingAppointments(user.id),
        db.getServices(business.id),
        db.getSubscription(user.id),
      ])
    : [[], [], null];

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="muted">Signed in as {user.email}</p>
        <div className="flex gap-2">
          {/* Only admins see the link. The admin page checks again. */}
          {user.role === "admin" && (
            <Link href="/admin" className="btn btn-secondary">
              Admin
            </Link>
          )}
          <SignOutButton />
        </div>
      </div>

      {!business ? (
        <section className="mt-8">
          <h2 className="text-xl font-bold">Set up your business</h2>
          <p className="muted mt-1">
            Customers will book at the link you choose, during your opening hours.
          </p>
          <BusinessForm business={null} timeZones={TIME_ZONES} />
        </section>
      ) : (
        <>
          <section className="mt-8">
            <h2 className="text-xl font-bold">{business.name}</h2>
            <p className="mt-1">
              Your booking page:{" "}
              <Link href={`/book/${business.slug}`} className="underline">
                /book/{business.slug}
              </Link>
            </p>
            {/* A late payment, or no subscription: the booking page is off
                until the owner subscribes. */}
            {subscription && !["active", "trialing"].includes(subscription.status) && (
              <PaymentNotice subscription={subscription}>
                <Link href="/billing" className="font-semibold underline">
                  Go to billing
                </Link>
              </PaymentNotice>
            )}
            {!subscription && (
              <p className="mt-4 rounded-lg border border-amber-700 p-4 dark:border-amber-400">
                Your booking page is off.{" "}
                <Link href="/billing" className="font-semibold underline">
                  Subscribe to Pro
                </Link>{" "}
                to start taking bookings.
              </p>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-xl font-bold">Upcoming appointments</h2>
            <AppointmentsList appointments={appointments} timeZone={business.timezone} />
          </section>

          <section className="mt-8">
            <h2 className="text-xl font-bold">Services</h2>
            <ServicesList services={services} />
          </section>

          <section className="mt-8">
            <h2 className="text-xl font-bold">Settings</h2>
            <BusinessForm business={business} timeZones={TIME_ZONES} />
          </section>
        </>
      )}
    </>
  );
}
