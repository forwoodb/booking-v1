/**
 * Tells an owner that their payment is late, and when their booking page
 * turns off (or that it already has). Shown on the dashboard and the billing
 * page. `children` is an optional link after the message.
 */
import type { Subscription } from "@/lib/db";

export function PaymentNotice({
  subscription: { subscribed, graceEnds },
  children,
}: {
  subscription: Subscription;
  children?: React.ReactNode;
}) {
  const date = graceEnds?.toLocaleDateString("en", { dateStyle: "long" });
  return (
    <p className="mt-4 rounded-lg border border-amber-700 p-4 dark:border-amber-400">
      {subscribed
        ? `Your last payment failed. Update your card by ${date} to keep your booking page on.`
        : "Your booking page is off because your payment is overdue. Update your card to turn it back on."}{" "}
      {children}
    </p>
  );
}
