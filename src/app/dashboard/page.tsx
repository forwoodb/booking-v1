/**
 * Dashboard ("/dashboard"): where a business owner sets up their business,
 * adds services and sees their appointments. Signed-in users only.
 *
 * Rendering (Cache Components + Partial Prerendering, see next.config.ts):
 * - The heading is static. It's prerendered at build time and sent
 *   instantly, which keeps First Contentful Paint fast.
 * - The rest needs the session and live data, so it streams in at request
 *   time inside <Suspense>, which shows the fallback until it arrives.
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 *       https://react.dev/reference/react/Suspense
 */

import type { Metadata } from "next";
import { Suspense } from "react";

import { Dashboard } from "@/components/Dashboard";

/** Page title and description, checked by Lighthouse SEO. */
export const metadata: Metadata = {
  title: "Dashboard",
  description: "Manage your business, services and appointments.",
};

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      <Suspense fallback={<p className="muted mt-6">Loading…</p>}>
        <Dashboard />
      </Suspense>
    </>
  );
}
