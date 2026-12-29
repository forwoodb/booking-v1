/**
 * Better Auth's HTTP endpoints (/api/auth/*). Our forms call Better Auth from
 * Server Actions instead, but these routes are part of the standard setup and
 * are needed for a browser client or social sign-in later.
 * Docs: https://www.better-auth.com/docs/integrations/next#create-api-route
 */
import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);
