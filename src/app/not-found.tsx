/**
 * 404 page, shown for any unknown URL.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/not-found
 */
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link href="/" className="btn btn-primary mt-6">
        Back home
      </Link>
    </>
  );
}
