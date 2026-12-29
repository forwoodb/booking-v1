/**
 * Admin page ("/admin"): lists every user. Admins only.
 *
 * The heading is static and sent instantly. The table needs the session and
 * live data, so it streams in at request time inside <Suspense>.
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 */
import type { Metadata } from "next";
import { Suspense } from "react";

import { FormError } from "@/components/FormError";
import { UsersTable } from "@/components/UsersTable";

export const metadata: Metadata = {
  title: "Admin",
  description: "All registered users.",
};

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
      <p className="muted mt-2">
        Everyone who has signed up. Edit a row and press Save, or delete it.
      </p>
      {/* Shows a message if the last save or delete failed. */}
      <Suspense>
        <FormError searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="muted mt-6">Loading…</p>}>
        <UsersTable />
      </Suspense>
    </>
  );
}
