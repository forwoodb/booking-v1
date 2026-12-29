/**
 * Sends emails with Resend. Needs `RESEND_API_KEY`.
 * Docs: https://resend.com/docs/send-with-nextjs
 *
 * `EMAIL_FROM` is the sender, e.g. "Booking <hello@yourdomain.com>". Its
 * domain must be verified in Resend. Without it, Resend's shared test
 * sender is used, which only delivers to your own Resend account's address.
 * Docs: https://resend.com/docs/dashboard/domains/introduction
 */
import "server-only";

import { after } from "next/server";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.EMAIL_FROM || "Booking <onboarding@resend.dev>";

/**
 * Emails a link, e.g. to verify an address or reset a password.
 *
 * `after` sends it once the response is done. The visitor doesn't wait, and
 * the response takes equally long whether or not an account exists, so its
 * timing doesn't reveal who has one.
 * Docs: https://nextjs.org/docs/app/api-reference/functions/after
 */
export function sendLinkEmail(to: string, subject: string, intro: string, url: string) {
  after(async () => {
    // Resend returns errors rather than throwing them, so log them here.
    const { error } = await resend.emails.send({
      from: FROM,
      to,
      subject,
      text: `${intro}\n\n${url}\n\nIf you didn’t ask for this, you can ignore this email.`,
      // `&` must be written `&amp;` inside an HTML attribute.
      html: `<p>${intro}</p>
<p><a href="${url.replaceAll("&", "&amp;")}">${subject}</a></p>
<p>If you didn’t ask for this, you can ignore this email.</p>`,
    });
    if (error) console.error("Email failed:", subject, error);
  });
}
