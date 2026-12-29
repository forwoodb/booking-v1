/**
 * Table of all users for the admin page. Each row can be edited (name,
 * email, role) and saved, or deleted after a confirmation.
 *
 * An async Server Component: it runs on the server and sends plain HTML,
 * so it adds no JavaScript to the page.
 * Docs: https://nextjs.org/docs/app/getting-started/server-and-client-components
 */
import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { deleteUser, updateUser } from "@/app/admin/actions";
import { DeleteButton } from "@/components/DeleteButton";
import { auth, getSession } from "@/lib/auth";

export async function UsersTable() {
  /*
   * Only admins may see this page. Signed-out visitors go to sign-in. For
   * signed-in non-admins we show the 404 page, which doesn't even reveal
   * that an admin page exists.
   * Docs: https://nextjs.org/docs/app/api-reference/functions/not-found
   */
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (session.user.role !== "admin") notFound();

  /*
   * `listUsers` checks the role again against the database. That matters
   * because the session cookie cache (src/lib/auth.ts) can still say
   * "admin" for a few minutes after a user is demoted. If it refuses, show
   * the 404 page too.
   * Docs: https://www.better-auth.com/docs/plugins/admin#list-users
   */
  const result = await auth.api
    .listUsers({
      query: { sortBy: "createdAt", sortDirection: "asc" },
      headers: await headers(),
    })
    .catch((e) => {
      if (isAPIError(e)) notFound();
      throw e;
    });
  const { users } = result;

  return (
    // Scrolls sideways on narrow screens instead of squashing the inputs.
    <div className="mt-6 overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-slate-300 dark:border-slate-700">
            <th scope="col" className="py-2 pr-2">Name</th>
            <th scope="col" className="py-2 pr-2">Email</th>
            <th scope="col" className="py-2 pr-2">Role</th>
            <th scope="col" className="py-2 pr-2">Joined</th>
            <th scope="col" className="py-2 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const formId = `user-${user.id}`;
            const isMe = user.id === session.user.id;
            return (
              /*
               * One form per row, like the dashboard's services list. The
               * inputs sit in different cells, so the `form` attribute links
               * them to the row's <form>. "Save" submits to `updateUser`,
               * "Delete" to `deleteUser`. The key includes the values, so the
               * inputs reset to the saved data after an update.
               * Docs: https://developer.mozilla.org/docs/Web/HTML/Element/input#form
               */
              <tr
                key={`${user.id}-${user.name}-${user.email}-${user.role}`}
                className="border-b border-slate-200 dark:border-slate-800"
              >
                <td className="py-2 pr-2">
                  <form id={formId} action={updateUser}>
                    <input type="hidden" name="id" value={user.id} />
                  </form>
                  <input
                    form={formId}
                    name="name"
                    required
                    defaultValue={user.name}
                    aria-label={`Name of ${user.email}`}
                    className="input min-w-32"
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    form={formId}
                    name="email"
                    type="email"
                    required
                    defaultValue={user.email}
                    aria-label={`Email of ${user.email}`}
                    className="input min-w-48"
                  />
                </td>
                <td className="py-2 pr-2">
                  {/* Admins can't change their own role (see actions.ts). */}
                  <select
                    form={formId}
                    name="role"
                    defaultValue={user.role === "admin" ? "admin" : "user"}
                    disabled={isMe}
                    aria-label={`Role of ${user.email}`}
                    className="input"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                {/* YYYY-MM-DD: the same on server and client, in every locale. */}
                <td className="py-2 pr-2 whitespace-nowrap">
                  {new Date(user.createdAt).toISOString().slice(0, 10)}
                </td>
                <td className="py-2">
                  <div className="flex justify-end gap-2">
                    <button
                      type="submit"
                      form={formId}
                      className="btn btn-secondary"
                    >
                      Save
                    </button>
                    {/* Admins can't delete themselves (Better Auth refuses). */}
                    {!isMe && (
                      <DeleteButton
                        formId={formId}
                        action={deleteUser}
                        message={`Delete ${user.email}? This also deletes their business and its appointments.`}
                      />
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
