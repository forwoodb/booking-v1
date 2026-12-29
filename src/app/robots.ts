/**
 * Generates /robots.txt at build time. Lighthouse SEO checks that the file is
 * valid and that the page being audited isn't blocked by it.
 * Docs: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 *       https://developer.chrome.com/docs/lighthouse/seo/invalid-robots-txt
 *       https://developer.chrome.com/docs/lighthouse/seo/is-crawlable
 *
 * All pages are allowed. Blocking a page here makes Lighthouse fail the
 * "Page is blocked from indexing" audit for it. Once you add authentication,
 * private pages are protected by the login check anyway.
 */
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
  };
}
