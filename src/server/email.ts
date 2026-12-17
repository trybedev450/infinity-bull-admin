import "server-only";
import { Resend } from "resend";

/** Sends through Resend when configured; otherwise prints to the server log (development). */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
    return;
  }
  const resend = new Resend(key);
  const { error } = await resend.emails.send({ from: process.env.EMAIL_FROM!, to, subject, text });
  if (error) throw new Error(`Email failed: ${error.message}`);
}
