/**
 * Home page ("/"). Prerendered at build time, except the sign-in buttons,
 * which depend on whether the visitor is signed in.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/page
 */
import Link from "next/link";
import { Suspense } from "react";

import { SignedOut } from "@/components/SignedOut";

export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Online booking for small businesses</h1>
      <p className="muted mt-2">
        Set your opening hours and services, share your booking link, and let
        customers pick a free time. No more double bookings.
      </p>
      <ol className="mt-6 list-decimal space-y-1 pl-5">
        <li>Create an account and set up your business.</li>
        <li>Add the services you offer and how long each takes.</li>
        <li>Share your link. Appointments appear on your dashboard.</li>
      </ol>
      {/*
       * Only signed-out visitors see these buttons.
       * <Link> navigates without a full page reload and prefetches the page.
       * Docs: https://nextjs.org/docs/app/api-reference/components/link
       */}
      <Suspense>
        <SignedOut>
          <div className="mt-6 flex gap-2">
            <Link href="/sign-up" className="btn btn-primary">
              Get started
            </Link>
            <Link href="/sign-in" className="btn btn-secondary">
              Sign in
            </Link>
          </div>
        </SignedOut>
      </Suspense>
    </>
  );
}
