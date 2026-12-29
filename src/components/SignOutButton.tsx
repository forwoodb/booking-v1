/**
 * Sign-out button. A tiny form that posts to the `signOut` Server Action,
 * so it needs no client JavaScript.
 * Docs: https://nextjs.org/docs/app/guides/forms
 */
import { signOut } from "@/app/(auth)/actions";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button type="submit" className="btn btn-secondary">
        Sign out
      </button>
    </form>
  );
}
