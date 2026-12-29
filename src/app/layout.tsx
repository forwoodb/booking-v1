/**
 * Root layout: the HTML shell shared by every page.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/layout#root-layout
 *
 * It's prerendered once at build time and pages stream into it. This static
 * shell is what makes the first paint fast. Only the "Sign in" link depends
 * on the visitor, so only it waits for the request (inside <Suspense>).
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SignedOut } from "@/components/SignedOut";

import "./globals.css";

/**
 * Default metadata. Pages set their own `title`, and `template` adds the
 * site name after it ("Dashboard · Booking"). Lighthouse SEO checks
 * for a title and a meta description.
 * Docs: https://nextjs.org/docs/app/getting-started/metadata-and-og-images
 */
export const metadata: Metadata = {
  title: { default: "Booking", template: "%s · Booking" },
  description: "Online appointment booking for small businesses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // `lang` lets screen readers choose the right language (Lighthouse a11y).
    <html lang="en">
      <body>
        <header className="border-b border-slate-200 dark:border-slate-800">
          <nav
            aria-label="Main"
            className="mx-auto flex max-w-3xl gap-6 px-4 py-3 font-semibold"
          >
            <Link href="/">Home</Link>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/billing">Billing</Link>
            {/* Empty fallback: the link appears at the end of the row, so
                nothing else moves when it does. */}
            <Suspense>
              <SignedOut>
                <Link href="/sign-in">Sign in</Link>
              </SignedOut>
            </Suspense>
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
