/**
 * Delete button for one row (a service, an appointment or a user). It asks for
 * confirmation before deleting.
 *
 * This is a Client Component because the confirmation dialog runs in the
 * browser. The Server Action to call is passed in as a prop, which Next.js
 * allows. Without JavaScript, the button still works, just without asking
 * first.
 * Docs: https://nextjs.org/docs/app/getting-started/server-and-client-components#using-client-components
 *       https://nextjs.org/docs/app/getting-started/mutating-data#passing-actions-as-props
 *       https://developer.mozilla.org/docs/Web/API/Window/confirm
 */
"use client";

type Props = {
  /** The id of the row's <form>, whose fields (e.g. the hidden id) are sent. */
  formId: string;
  /** The Server Action that deletes the row. */
  action: (formData: FormData) => Promise<void>;
  /** The question to ask, e.g. `Delete “Haircut”?` */
  message: string;
  /** The button's text. */
  label?: string;
};

export function DeleteButton({ formId, action, message, label = "Delete" }: Props) {
  return (
    <button
      type="submit"
      // Submit the row's form, but to `action` instead of the form's own
      // update action.
      form={formId}
      formAction={action}
      // Skip the inputs' `required` checks: deleting doesn't need them.
      formNoValidate
      // Cancel the submit unless the user confirms.
      onClick={(event) => {
        if (!confirm(message)) event.preventDefault();
      }}
      className="btn btn-danger"
    >
      {label}
    </button>
  );
}
