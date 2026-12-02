import "server-only";

import nodemailer from "nodemailer";

/**
 * Mail helper for Better Auth emails (verification code / link).
 *
 * - When GMAIL_USER + GMAIL_APP_PASSWORD are configured, mail is sent for
 *   real through Gmail SMTP via Nodemailer.
 * - Otherwise (dev without mail setup) the full message — including the
 *   verification code/link — is printed to the Next.js server console
 *   instead of throwing, so the dev flow stays testable.
 *
 * Never throws: a mail failure must not crash an auth request.
 */
export async function sendMail(options: {
  to: string;
  subject: string;
  text: string;
  /** Optional branded HTML version (see lib/mail-templates.ts). When
   *  present, Nodemailer sends multipart mail: HTML for clients that
   *  render it, the plain `text` above everywhere else. */
  html?: string;
}): Promise<void> {
  const gmailUser = process.env.GMAIL_USER;
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD;

  if (!gmailUser || !gmailAppPassword) {
    console.log(
      [
        "",
        "================ [DEV MAIL — Gmail not configured] ================",
        `To: ${options.to}`,
        `Subject: ${options.subject}`,
        options.text,
        "===================================================================",
        "",
      ].join("\n"),
    );
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: gmailUser, pass: gmailAppPassword },
    });
    await transporter.sendMail({
      from: `"RPL Tournament Management System" <${gmailUser}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      ...(options.html ? { html: options.html } : {}),
    });
  } catch (error) {
    console.error("[mail] Failed to send email via Gmail:", error);
    console.log(
      `[DEV MAIL FALLBACK] To: ${options.to} | Subject: ${options.subject}\n${options.text}`,
    );
  }
}

export function isMailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}
