import "server-only";
import type { FormsConfig } from "./config";

/** Send the notification email through Resend's API (https://resend.com/docs/api-reference/emails/send-email). */
export async function sendNotification(
  email: NonNullable<FormsConfig["email"]>,
  message: { subject: string; text: string; replyTo?: string },
): Promise<void> {
  // RESEND_API_URL only exists to point tests at a mock server.
  const res = await fetch(`${process.env.RESEND_API_URL ?? "https://api.resend.com"}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${email.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: email.from,
      to: email.to,
      subject: message.subject,
      text: message.text,
      ...(message.replyTo ? { reply_to: message.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}
