/**
 * Error boundary: shown instead of the page if rendering throws, for example
 * when the database can't be reached. The header from the layout stays.
 *
 * It must be a Client Component, because `retry` runs in the browser.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/error
 */
"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div role="alert">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <button type="button" onClick={() => retry()} className="btn btn-primary mt-6">
        Try again
      </button>
    </div>
  );
}
