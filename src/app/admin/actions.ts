/**
 * Server Actions for the admin page: update and delete users.
 *
 * They call Better Auth's admin plugin, which checks on the server that the
 * caller is a signed-in admin (and refuses otherwise), so these actions are
 * safe even though anyone can POST to them.
 * Docs: https://www.better-auth.com/docs/plugins/admin
 *       https://nextjs.org/docs/app/guides/data-security
 */
"use server";

import { isAPIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth, cancelSubscriptions, getSession } from "@/lib/auth";

/** Reads a trimmed text field from the submitted form. */
function field(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

/**
 * Runs an admin call. On success, reloads /admin with fresh data. If Better
 * Auth refuses (email already taken, not an admin…), reloads /admin with the
 * error's code, which the page shows as a fixed message.
 *
 * `redirect` works by throwing, so it's called outside the try/catch.
 * Docs: https://nextjs.org/docs/app/api-reference/functions/redirect
 */
async function run(call: () => Promise<unknown>) {
  let code: string | undefined;
  try {
    await call();
  } catch (e) {
    if (!isAPIError(e)) throw e;
    code = e.body?.code ?? "unknown";
  }
  revalidatePath("/admin");
  redirect(code ? `/admin?error=${encodeURIComponent(code)}` : "/admin");
}

/*
 * Update a user's name, email and role.
 * Docs: https://www.better-auth.com/docs/plugins/admin#update-user
 */
export async function updateUser(formData: FormData) {
  // Checked against the database, so the self-role rule uses the real id.
  const session = await getSession({ fresh: true });
  const userId = field(formData, "id");
  const role = field(formData, "role");

  const data: Record<string, string> = {
    name: field(formData, "name"),
    email: field(formData, "email").toLowerCase(),
  };
  /*
   * Only accept the two known roles. Admins can't change their own role,
   * so the last admin can't lock everyone out of this page by accident.
   * (Their own role dropdown is disabled, and a disabled field isn't sent.)
   */
  if ((role === "user" || role === "admin") && userId !== session?.user.id) {
    data.role = role;
  }

  await run(async () =>
    auth.api.adminUpdateUser({
      body: { userId, data },
      headers: await headers(),
    }),
  );
}

/*
 * Delete a user, with their sessions, accounts and business (its services
 * and appointments go too, via ON DELETE CASCADE in src/lib/db.ts). Better
 * Auth refuses to let admins delete themselves.
 * Docs: https://www.better-auth.com/docs/plugins/admin#remove-user
 *
 * Then cancel their Stripe subscriptions, or Stripe would keep charging a
 * user who no longer exists. This runs only after a successful delete,
 * because `removeUser` throws (and stops here) for non-admins.
 */
export async function deleteUser(formData: FormData) {
  const userId = field(formData, "id");
  await run(async () => {
    await auth.api.removeUser({ body: { userId }, headers: await headers() });
    await cancelSubscriptions(userId);
  });
}
