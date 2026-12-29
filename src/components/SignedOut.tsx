/**
 * Renders its children only for visitors who are NOT signed in, e.g. to hide
 * "Sign in" links from signed-in users.
 *
 * It reads the session cookie, which needs the request, so wrap it in
 * <Suspense>. The rest of the page then stays in the static shell and is
 * sent instantly; this part streams in a moment later.
 * Docs: https://nextjs.org/docs/app/getting-started/caching
 *       https://www.better-auth.com/docs/integrations/next#server-component
 */
import type { ReactNode } from "react";

import { getSession } from "@/lib/auth";

export async function SignedOut({ children }: { children: ReactNode }) {
  const session = await getSession();
  return session ? null : children;
}
