/**
 * Public booking page ("/book/<slug>"), where a business's customers book
 * an appointment. Anyone can open it; no account is needed.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/dynamic-routes
 *
 * Everything on it depends on the business in the URL, so it all streams in
 * at request time inside <Suspense>.
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 */
import type { Metadata } from "next";
import { Suspense } from "react";

import { BookingPanel } from "@/components/BookingPanel";

export const metadata: Metadata = {
  title: "Book an appointment",
  description: "Pick a service and a time that suits you.",
};

export default function BookPage({ params, searchParams }: PageProps<"/book/[slug]">) {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <BookingPanel params={params} searchParams={searchParams} />
    </Suspense>
  );
}
