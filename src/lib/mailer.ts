/**
 * Extra feature: email the attendee their private link, and tell people when they are
 * promoted from the waitlist. Automatic promotion is useless if the person never finds out.
 *
 * Mail is sent after the database commit and is best effort: a failure is logged and never
 * undoes a sign-up or a cancellation. With docker compose, mail goes to Mailpit
 * (http://localhost:8025). Without SMTP_URL, messages are only logged.
 */
import nodemailer, { type Transporter } from "nodemailer";
import { getPool } from "./db";
import { formatEventTime } from "./format";
import type { Person } from "./seats";

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter === undefined) {
    // Parse the URL ourselves: passing the string makes nodemailer use the deprecated url.parse().
    const url = process.env.SMTP_URL ? new URL(process.env.SMTP_URL) : null;
    transporter = url
      ? nodemailer.createTransport({
          host: url.hostname,
          port: Number(url.port) || (url.protocol === "smtps:" ? 465 : 587),
          secure: url.protocol === "smtps:",
          auth: url.username
            ? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) }
            : undefined,
        })
      : null;
  }
  return transporter;
}

const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const FROM = process.env.MAIL_FROM ?? "Seats <no-reply@seats.local>";

async function send(to: string, subject: string, text: string) {
  const t = getTransporter();
  if (!t) {
    console.info(`[mail] to=${to} subject="${subject}" (SMTP_URL not set, not sent)`);
    return;
  }
  try {
    await t.sendMail({ from: FROM, to, subject, text });
  } catch (error) {
    // Logged without the body: it contains the private link.
    console.error(`[mail] failed to send "${subject}" to ${to}:`, (error as Error).message);
  }
}

async function eventInfo(eventId: string) {
  const { rows } = await getPool().query<{ title: string; starts_at: Date }>(
    "SELECT title, starts_at FROM events WHERE id = $1",
    [eventId],
  );
  return rows[0];
}

export async function sendSignUpEmail(input: {
  name: string;
  email: string;
  eventId: string;
  status: "confirmed" | "waitlisted";
  position: number | null;
  token: string;
}) {
  const event = await eventInfo(input.eventId);
  if (!event) return;
  const when = formatEventTime(event.starts_at);
  const state =
    input.status === "confirmed"
      ? "You have a seat."
      : `The event is full, so you are on the waitlist at position ${input.position}. If someone cancels, the first person on the waitlist gets their seat automatically, and we will email you.`;
  await send(
    input.email,
    input.status === "confirmed" ? `You're in: ${event.title}` : `You're on the waitlist: ${event.title}`,
    [
      `Hi ${input.name},`,
      "",
      `${event.title}, ${when}.`,
      state,
      "",
      "Your private link, to check your spot or cancel it (keep it to yourself):",
      `${appUrl()}/r/${input.token}`,
    ].join("\n"),
  );
}

export async function notifyPromoted(eventId: string, promoted: Person[]) {
  if (promoted.length === 0) return;
  const event = await eventInfo(eventId);
  if (!event) return;
  const when = formatEventTime(event.starts_at);
  await Promise.all(
    promoted.map((p) =>
      send(
        p.email,
        `A seat opened up: ${event.title}`,
        [
          `Hi ${p.name},`,
          "",
          `Someone cancelled, and you moved from the waitlist to a confirmed seat for ${event.title}, ${when}.`,
          "",
          "If you can no longer come, please cancel with the private link from your sign-up email, so the next person gets the seat.",
          `Event page: ${appUrl()}/events/${eventId}`,
        ].join("\n"),
      ),
    ),
  );
}
