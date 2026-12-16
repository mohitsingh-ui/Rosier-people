import { cn } from "@/lib/utils";

export type Session = { inAt: string; outAt: string | null };

const TZ = "Asia/Kolkata";
export function istMin(iso: string | number) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  return Number(p.find((x) => x.type === "hour")!.value) * 60 + Number(p.find((x) => x.type === "minute")!.value);
}
export const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }) : "—");
export const hm = (m: number) => `${Math.floor(m / 60)}h ${String(Math.max(0, m) % 60).padStart(2, "0")}m`;
const span = (a: string, b: string | number) => Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));

/** Live totals for a day of sessions: effective (checked-in time), gross (first in → last out / now), breaks. */
export function totals(sessions: Session[], now: number) {
  const s = [...sessions].sort((a, b) => a.inAt.localeCompare(b.inAt));
  const open = s.find((x) => !x.outAt) ?? null;
  const effective = s.reduce((t, x) => t + span(x.inAt, x.outAt ?? now), 0);
  const end = open ? now : s.length ? Math.max(...s.map((x) => new Date(x.outAt!).getTime())) : 0;
  const gross = s.length ? span(s[0].inAt, end) : 0;
  return { open, effective, gross, breaks: Math.max(0, gross - effective), first: s[0]?.inAt ?? null, last: open ? null : s.at(-1)?.outAt ?? null };
}

/**
 * Keka-style day bar: each check-in → check-out session is a coloured block on a 24h-ish
 * track; the shift window is shaded behind it.
 */
export function DayTimeline({ sessions, shift, now, className, showScale = true }: { sessions: Session[]; shift?: { startTime: string; endTime: string }; now?: number; className?: string; showScale?: boolean }) {
  const toMin = (hmText: string) => { const [h, m] = hmText.split(":").map(Number); return h * 60 + m; };
  const sStart = shift ? toMin(shift.startTime) : 9 * 60, sEnd = shift ? toMin(shift.endTime) : 18 * 60;
  const mins = sessions.flatMap((x) => [istMin(x.inAt), x.outAt ? istMin(x.outAt) : now ? istMin(now) : istMin(x.inAt)]);
  const lo = Math.max(0, Math.floor((Math.min(sStart - 60, ...mins) ) / 60) * 60);
  const hi = Math.min(24 * 60, Math.ceil((Math.max(sEnd + 60, ...mins)) / 60) * 60);
  const pct = (m: number) => `${((Math.min(hi, Math.max(lo, m)) - lo) / (hi - lo)) * 100}%`;
  const width = (a: number, b: number) => `${(Math.max(4, Math.min(hi, b) - Math.max(lo, a)) / (hi - lo)) * 100}%`;
  const ticks: number[] = [];
  for (let m = lo; m <= hi; m += hi - lo > 12 * 60 ? 180 : 120) ticks.push(m);
  return (
    <div className={cn("w-full", className)}>
      <div className="relative h-3.5 rounded-full bg-soft overflow-hidden" role="img" aria-label={`${sessions.length} session${sessions.length === 1 ? "" : "s"}`}>
        <div className="absolute inset-y-0 bg-brand-100/70" style={{ left: pct(sStart), width: width(sStart, sEnd) }} />
        {sessions.map((x, i) => {
          const a = istMin(x.inAt), b = x.outAt ? istMin(x.outAt) : now ? istMin(now) : a + 5;
          return <div key={i} title={`${clock(x.inAt)} – ${x.outAt ? clock(x.outAt) : "now"}`}
            className={cn("absolute inset-y-0.5 rounded-full", x.outAt ? "bg-gradient-to-r from-teal to-green" : "bg-gradient-to-r from-orange to-amber animate-pulse")}
            style={{ left: pct(a), width: width(a, b) }} />;
        })}
      </div>
      {showScale && (
        <div className="relative h-4 mt-1 text-[10px] text-faint tabular-nums">
          {ticks.map((m) => <span key={m} className="absolute -translate-x-1/2" style={{ left: pct(m) }}>{m === 0 || m === 1440 ? "12a" : m < 720 ? `${m / 60}a` : m === 720 ? "12p" : `${m / 60 - 12}p`}</span>)}
        </div>
      )}
    </div>
  );
}
