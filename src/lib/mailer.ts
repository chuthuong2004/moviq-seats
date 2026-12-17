/**
 * Extra feature: email the attendee their private link, and tell people when they are
 * promoted from the waitlist. Automatic promotion is useless if the person never finds out.
 *
 * Mail is sent after the database commit and is best effort (docs/decisions/003): every
 * failure is caught and logged, never thrown, so it cannot undo a sign-up or a cancellation
 * or stop the user from seeing their private link. With docker compose, mail goes to Mailpit
 * (http://localhost:8025). Without SMTP_URL, messages are only logged.
 */
import nodemailer, { type Transporter } from "nodemailer";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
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
          // nodemailer waits up to 2 minutes by default; fail fast instead.
          connectionTimeout: 5_000,
          greetingTimeout: 5_000,
          socketTimeout: 10_000,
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

/** Runs a mail job and swallows every error. Logs never include the body (it holds the private link). */
async function bestEffort(label: string, job: () => Promise<void>) {
  try {
    await job();
  } catch (error) {
    // Code only: nodemailer's messages can contain the recipient's address (personal data).
    const { code, responseCode } = error as { code?: string; responseCode?: number };
    console.error(`[mail] ${label} failed: ${code ?? "error"}${responseCode ? ` ${responseCode}` : ""}`);
  }
}

async function send(to: string, subject: string, text: string) {
  const t = getTransporter();
  if (!t) {
    console.info(`[mail] subject="${subject}" not sent: SMTP_URL is not set`);
    return;
  }
  await t.sendMail({ from: FROM, to, subject, text });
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
  locale: Locale;
  status: "confirmed" | "waitlisted";
  position: number | null;
  token: string;
}) {
  await bestEffort("sign-up email", async () => {
    const event = await eventInfo(input.eventId);
    if (!event) return;
    const t = await getTranslations({ locale: input.locale, namespace: "email" });
    const when = formatEventTime(event.starts_at, input.locale);
    const confirmed = input.status === "confirmed";
    await send(
      input.email,
      t(confirmed ? "confirmedSubject" : "waitlistedSubject", { title: event.title }),
      [
        t("hi", { name: input.name }),
        "",
        t("when", { title: event.title, when }),
        confirmed ? t("confirmedBody") : t("waitlistedBody", { position: input.position ?? 0 }),
        "",
        t("privateLink"),
        `${appUrl()}/r/${input.token}`,
      ].join("\n"),
    );
  });
}

/** Each promoted person is emailed in the language they signed up in. */
export async function notifyPromoted(eventId: string, promoted: Person[]) {
  if (promoted.length === 0) return;
  await bestEffort("promotion email", async () => {
    const event = await eventInfo(eventId);
    if (!event) return;
    await Promise.all(
      promoted.map(async (p) => {
        const t = await getTranslations({ locale: p.locale, namespace: "email" });
        const when = formatEventTime(event.starts_at, p.locale);
        await send(
          p.email,
          t("promotedSubject", { title: event.title }),
          [
            t("hi", { name: p.name }),
            "",
            t("promotedBody", { title: event.title, when }),
            "",
            t("promotedCancel"),
            t("eventPage", { url: `${appUrl()}/events/${eventId}` }),
          ].join("\n"),
        );
      }),
    );
  });
}
