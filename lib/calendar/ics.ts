import { randomBytes } from "node:crypto";
import type { Assignment } from "@/lib/db/assignments";
import { PROGRAM_ZONE } from "@/lib/week";

/**
 * iCalendar (RFC 5545) for the subscription feeds. Pure: rows in, text out.
 *
 * Every assignment is an all-day event keyed by its row ID, so a subscribed
 * calendar updates the event in place when the row changes and drops it when
 * the row is deleted. Nothing is pushed anywhere: the feed is rebuilt from the
 * database whenever the calendar app asks, on that app's schedule.
 */

export type CalendarEvent = {
  uid: string;
  /** `YYYY-MM-DD`, a Chicago calendar day. */
  date: string;
  summary: string;
  description: string;
  url: string;
  updatedAt: Date;
};

/** 192 random bits, URL-safe. The token is the only thing guarding a feed. */
export function newCalendarToken(): string {
  return randomBytes(24).toString("base64url");
}

const UID_DOMAIN = "toptierscholarsystems.com";

/**
 * `url` is where the event links back to: the student's own assignment page in
 * their feed, the student's profile in the staff feed. `studentName` is set only
 * for the staff feed, where events from every student share one calendar.
 */
export function assignmentToEvent(
  a: Pick<Assignment, "id" | "title" | "className" | "date" | "kind" | "notes" | "completedAt" | "author" | "updatedAt">,
  { url, studentName }: { url: string; studentName?: string }
): CalendarEvent {
  const summary = [
    a.completedAt ? "✓ " : "",
    studentName ? `${studentName} — ` : "",
    a.kind === "due" ? "Due: " : "Plan: ",
    a.title,
    a.className ? ` (${a.className})` : "",
  ].join("");
  const byline = studentName
    ? a.author === "admin" ? "Added by staff." : "Added by the student."
    : a.author === "admin" ? "Assigned by your consultant." : null;
  const description = [a.notes?.trim(), byline, a.completedAt ? "Marked done." : null, `Open: ${url}`]
    .filter(Boolean)
    .join("\n\n");
  return { uid: `${a.id}@${UID_DOMAIN}`, date: a.date, summary, description, url, updatedAt: a.updatedAt };
}

export function buildCalendar({ name, events }: { name: string; events: CalendarEvent[] }): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Top Tier Scholar Systems//Assignments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    `X-WR-TIMEZONE:${PROGRAM_ZONE}`,
    // Apple and Outlook honour these; Google refreshes on its own schedule.
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of events) {
    const stamp = utcStamp(e.updatedAt);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      `LAST-MODIFIED:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate(e.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(e.date))}`,
      `SUMMARY:${escapeText(e.summary)}`,
      `DESCRIPTION:${escapeText(e.description)}`,
      `URL:${e.url}`,
      // An assignment is not a meeting: don't mark the day busy.
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** TEXT values escape backslash, semicolon, comma and newline (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * Lines longer than 75 octets continue on the next line after CRLF + space
 * (§3.1). Measured in UTF-8 bytes and split only between code points, so a
 * ✓ or an emoji in a title is never cut in half.
 */
export function fold(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // The first line holds 75 octets; continuation lines lose one to the leading space.
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

function compactDate(date: string): string {
  return date.replace(/-/g, "");
}

/** Calendar arithmetic on the date alone, so no time zone can shift it. */
function nextDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

function utcStamp(at: Date): string {
  return at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
