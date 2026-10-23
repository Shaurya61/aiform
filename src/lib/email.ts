import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { site } from "@/lib/site";

type Email = { to: string; subject: string; html: string; text: string };

let transport: Transporter | undefined;

/**
 * Sends over SMTP (any provider: Gmail app password, Brevo, Amazon SES, Resend,
 * or a self-hosted server). In development without SMTP settings, prints the
 * email to the server console so flows can be tested locally.
 */
export async function sendEmail(email: Email) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST) {
    if (process.env.NODE_ENV === "production") throw new Error("Email isn't configured: set SMTP_HOST, SMTP_USER and SMTP_PASS");
    console.info(`\n──── Email (dev, not sent) ────\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n───────────────────────────────\n`);
    return;
  }
  const port = Number(SMTP_PORT ?? 587);
  transport ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  try {
    await transport.sendMail({ from: process.env.EMAIL_FROM ?? `${site.name} <${SMTP_USER}>`, ...email });
  } catch (error) {
    console.error("SMTP send failed", error);
    throw new Error("Couldn’t send the email");
  }
}

export function codeEmail(code: string, purpose: "verify_email" | "reset_password") {
  const action = purpose === "verify_email" ? "confirm your email" : "reset your password";
  const subject = purpose === "verify_email" ? `${code} is your ${site.name} verification code` : `${code} is your ${site.name} password reset code`;
  const text = `Use this code to ${action}: ${code}\n\nIt expires in 10 minutes. If you didn’t ask for this, you can ignore this email.`;
  const html = `<!doctype html><html><body style="margin:0;background:#FAFAFB;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1A1D24">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border:1px solid #E4E6EB;border-radius:12px">
      <tr><td style="padding:32px">
        <p style="margin:0 0 24px;font-weight:700;font-size:18px">${site.name}</p>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.5">Use this code to ${action}:</p>
        <p style="margin:0 0 24px;font-size:34px;font-weight:700;letter-spacing:8px"><span style="background:#FBE77A;padding:2px 10px">${code}</span></p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:#5B6170">It expires in 10 minutes. If you didn’t ask for this, you can ignore this email.</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
  return { subject, text, html };
}
