/**
 * Next.js configuration.
 * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js
 */
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
   * Cache Components: pages are prerendered into a static shell by default,
   * and anything that needs request-time data streams in through <Suspense>.
   * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents
   */
  cacheComponents: true,

  /*
   * Partial Prefetching: <Link> prefetches only the static shell of the target
   * page, which makes navigation feel instant without over-fetching.
   * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js/partialPrefetching
   */
  partialPrefetching: true,

  /*
   * Don't send the `X-Powered-By: Next.js` header. It's a few wasted bytes
   * per response and tells attackers which framework to target.
   * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js/poweredByHeader
   */
  poweredByHeader: false,

  experimental: {
    // Lets coding agents report Next.js issues (set by create-next-app).
    agentFeedback: true,

    /*
     * Put the CSS inside the HTML in a <style> tag instead of a separate
     * <link> file. The browser can then paint as soon as the HTML arrives,
     * with no extra render-blocking request. That improves First and Largest
     * Contentful Paint, the main Lighthouse Performance metrics. It's a good
     * fit because Tailwind keeps our CSS to a few KB.
     * Trade-off: the CSS can't be cached apart from the HTML.
     * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js/inlineCss
     */
    inlineCss: true,
  },

  /*
   * Basic security headers on every response. Lighthouse Best Practices
   * reports on these, and they're good hygiene anyway.
   * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js/headers
   *       https://developer.mozilla.org/docs/Web/HTTP/Headers
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Stop browsers from guessing a file's type (MIME sniffing).
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Forbid other sites from showing this app in a frame (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          // Send only the origin, not the full URL, to other sites.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Isolate the browsing context from cross-origin windows.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },

  /*
   * Run Tailwind CSS through Turbopack (the default bundler in Next.js 16).
   * Docs: https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack
   */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
