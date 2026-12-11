"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CalendarPlus, Check, Copy, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { FeedResult } from "@/lib/calendar/feeds";
import { cn } from "@/lib/utils";

type Feed = { url: string; includePlans?: boolean };

/**
 * The "add this to my calendar" control shared by the portal and /berfday. The
 * link is fetched when the panel first opens, which is also when a token is
 * created, so people who never open it never have a live URL.
 */
export function SubscribePanel({
  label,
  intro,
  load,
  reset,
  setIncludePlans,
}: {
  label: string;
  intro: string;
  load: () => Promise<FeedResult>;
  reset: () => Promise<FeedResult>;
  /** Staff feed only: whether students' plan items are included. */
  setIncludePlans?: (include: boolean) => Promise<FeedResult>;
}) {
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const wrapper = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const run = (action: () => Promise<FeedResult>, after?: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (result.error !== undefined) {
        setError(result.error);
        return;
      }
      setError(null);
      setFeed({ url: result.url, includePlans: result.includePlans });
      after?.();
    });

  function toggle() {
    const next = !open;
    setOpen(next);
    setConfirmingReset(false);
    if (next && !feed) run(load);
  }

  // Closes on Escape and on a click outside, like any popover.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onPointer = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  async function copy() {
    if (!feed) return;
    try {
      await navigator.clipboard.writeText(feed.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn't copy. Select the link and copy it instead.");
    }
  }

  const webcal = feed?.url.replace(/^https?:\/\//, "webcal://");
  const google = webcal && `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;

  return (
    <div ref={wrapper} className="relative">
      <Button
        type="button"
        variant="line"
        size="portal"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <CalendarPlus aria-hidden /> {label}
      </Button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className="absolute right-0 top-full z-30 mt-2 grid w-[min(25rem,calc(100vw-2rem))] gap-3 rounded-[9px] border-[1.5px] border-line bg-card p-4 text-left shadow-[0_8px_24px_rgba(23,39,79,0.14)]"
        >
          <p className="text-[0.8125rem] text-subtle text-pretty">{intro}</p>

          {!feed ? (
            <p className="text-[0.8125rem] font-medium text-subtle" aria-live="polite">
              {error ?? "Getting your link…"}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <a
                  href={google}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "ink", size: "portal-sm" })}
                >
                  Add to Google Calendar
                </a>
                <a href={webcal} className={buttonVariants({ variant: "line", size: "portal-sm" })}>
                  Apple / Outlook
                </a>
              </div>

              <div className="flex gap-2">
                <input
                  readOnly
                  value={feed.url}
                  aria-label="Calendar link"
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-8 min-w-0 flex-1 rounded-md border-[1.5px] border-line bg-[#faf7f0] px-2 font-mono text-[0.6875rem] text-ink outline-none focus-visible:border-gold"
                />
                <Button type="button" variant="line" size="portal-sm" onClick={copy}>
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>

              {setIncludePlans && (
                <label className="flex items-center gap-2 text-[0.8125rem] font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={feed.includePlans ?? true}
                    disabled={pending}
                    onChange={(e) => {
                      const include = e.currentTarget.checked;
                      run(() => setIncludePlans(include));
                    }}
                    className="size-4 accent-[var(--color-ink)]"
                  />
                  Include students&rsquo; plan items (not just due dates)
                </label>
              )}

              <p className="text-[0.75rem] text-subtle text-pretty">
                Google Calendar can take up to a day to show changes; Apple and Outlook check about
                hourly. Anyone with this link can see these assignments, so keep it private.
              </p>

              <div className="border-t border-line pt-3">
                {confirmingReset ? (
                  <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
                    <span className="font-medium text-ink">
                      The old link stops working. Calendars using it need re-adding.
                    </span>
                    <Button
                      type="button"
                      variant="destructive"
                      size="portal-sm"
                      disabled={pending}
                      onClick={() => run(reset, () => setConfirmingReset(false))}
                    >
                      Reset link
                    </Button>
                    <Button type="button" variant="ghost" size="portal-sm" onClick={() => setConfirmingReset(false)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-subtle hover:text-ink"
                  >
                    <RefreshCw className="size-3.5" aria-hidden /> Reset link
                  </button>
                )}
              </div>

              {error && (
                <p role="alert" className={cn("text-sm text-destructive")}>
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
