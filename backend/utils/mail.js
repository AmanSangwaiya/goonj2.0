import { ClubSettings } from "../models/ClubSettings.js";

// Brevo SMTP API credentials and verified sender remain server-side only.
export async function sendContactMail({ name, email, message }) {
  const { BREVO_API_KEY, MAIL_FROM_EMAIL } = process.env;
  const settings = await ClubSettings.findOne({ key: "main" }).lean();
  const to = settings?.contactEmail;
  if (!to) throw new Error("Contact email has not been configured by an administrator.");
  if (!BREVO_API_KEY || !MAIL_FROM_EMAIL) throw new Error("Email delivery is not configured on the server.");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": BREVO_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      sender: { name: "Goonj Website", email: MAIL_FROM_EMAIL },
      to: [{ email: to }],
      replyTo: { email, name },
      subject: "New Contact Inquiry – Goonj Society",
      textContent: `Visitor Name: ${name}\nVisitor Email: ${email}\n\nMessage:\n${message}`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Email provider rejected the message (${response.status}).`);
  return true;
}
