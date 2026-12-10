import { getBaseUrl } from "@/lib/email/resend";
import { todayInProgram } from "@/lib/week";

/** How far back a feed reaches. Older entries drop off subscribed calendars. */
const LOOKBACK_DAYS = 60;

export function feedStart(now: Date = new Date()): string {
  const [y, m, d] = todayInProgram(now).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - LOOKBACK_DAYS)).toISOString().slice(0, 10);
}

/** The `.ics` suffix is only for calendar apps that look for one; the token is the rest. */
export function tokenFromParam(param: string): string {
  return param.endsWith(".ics") ? param.slice(0, -4) : param;
}

export function studentFeedUrl(token: string): string {
  return `${getBaseUrl()}/api/calendar/student/${token}.ics`;
}

export function staffFeedUrl(token: string): string {
  return `${getBaseUrl()}/api/calendar/staff/${token}.ics`;
}

export function calendarResponse(body: string, filename: string): Response {
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${filename}.ics"`,
      // Always rebuilt: an edit should reach the next fetch, and the URL is a secret.
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

export function feedNotFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

/** What the subscribe panel's actions return. Not routed through runAction: nothing on the page changes, so there is nothing to refresh. */
export type FeedResult = { url: string; includePlans?: boolean; error?: undefined } | { error: string };

export async function feedAction(fn: () => Promise<{ url: string; includePlans?: boolean }>): Promise<FeedResult> {
  try {
    return await fn();
  } catch (error) {
    console.error("Calendar feed action failed", error);
    return { error: "Couldn't load the calendar link. Try again." };
  }
}
