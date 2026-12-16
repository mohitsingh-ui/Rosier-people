"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogIn, LogOut, MapPin, Coffee, Timer, Hourglass } from "lucide-react";
import { checkIn, checkOut } from "@/server/attendance";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { DayTimeline, clock, hm, totals, type Session } from "@/components/attendance/timeline";

type Props = {
  record: { status: string; sessions: Session[] } | null;
  shift: { name: string; startTime: string; endTime: string };
  onLeave?: string | null;
  compact?: boolean;
};

/** Keka-style clock card. Check in and out as many times as you like in a day. */
export function AttendanceWidget({ record, shift, onLeave, compact }: Props) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const sessions = record?.sessions ?? [];
  const t = totals(sessions, now ?? Date.now());
  const isIn = !!t.open;

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast("success", r.message ?? "Done"); router.refresh(); } else toast("error", r.error ?? "Couldn't do that");
    });

  const withLocation = (go: (loc: { source: "WEB" | "MOBILE" | "GPS"; latitude?: number; longitude?: number }) => void) => {
    const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches;
    if (navigator.geolocation && isMobile) {
      navigator.geolocation.getCurrentPosition(
        (p) => go({ source: "GPS", latitude: p.coords.latitude, longitude: p.coords.longitude }),
        () => go({ source: "MOBILE" }),
        { timeout: 5000, maximumAge: 60000 },
      );
    } else go({ source: "WEB" });
  };
  const doCheckIn = () => withLocation((loc) => run(() => checkIn(loc)));
  const doCheckOut = () => withLocation((loc) => run(() => checkOut(loc)));

  const time = now ? new Date(now).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }) : "";
  const stats = [
    { label: "Effective", value: hm(t.effective), Icon: Timer, c: "text-teal bg-teal-bg" },
    { label: "Gross", value: hm(t.gross), Icon: Hourglass, c: "text-violet bg-violet-bg" },
    { label: "Break", value: hm(t.breaks), Icon: Coffee, c: "text-orange bg-orange-bg" },
  ];

  return (
    <div className={compact ? "" : "card overflow-hidden"}>
      {!compact && (
        <div className={cn("px-5 pt-4 pb-4 text-white", isIn ? "bg-gradient-to-br from-teal to-green" : "hero")}>
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-white">Today&apos;s attendance</h3>
            {onLeave ? <StatusBadge status="LEAVE" /> : record?.status && sessions.length ? <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-medium">{isIn ? "● Checked in" : "Checked out"}</span> : <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px]">Not checked in</span>}
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <div className="text-[30px] leading-none font-semibold tracking-tight tabular-nums" suppressHydrationWarning>{time || " "}</div>
              <div className="text-[12px] text-white/80 mt-1.5">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</div>
            </div>
            <div className="text-right text-[12px] leading-5 text-white/85">
              <div>First in <span className="font-semibold text-white tabular-nums">{clock(t.first)}</span></div>
              <div>Last out <span className="font-semibold text-white tabular-nums">{clock(t.last)}</span></div>
            </div>
          </div>
        </div>
      )}
      <div className="p-5">
        <div className="grid grid-cols-3 gap-2">
          {stats.map(({ label, value, Icon, c }) => (
            <div key={label} className="rounded-ctl border border-line px-2.5 py-2">
              <div className="flex items-center gap-1.5 text-[11.5px] text-muted"><span className={cn("size-5 rounded-md grid place-items-center", c)}><Icon className="size-3" /></span>{label}</div>
              <div className="text-[15px] font-semibold tabular-nums mt-1" suppressHydrationWarning>{value}</div>
            </div>
          ))}
        </div>

        <div className="mt-4">
          <DayTimeline sessions={sessions} shift={shift} now={now ?? undefined} />
        </div>

        <div className="mt-3">
          {onLeave ? (
            <p className="text-[13px] text-muted rounded-ctl bg-plum-bg px-3 py-2.5">You&apos;re on {onLeave.toLowerCase()} today. Enjoy the break.</p>
          ) : isIn ? (
            <Button onClick={doCheckOut} disabled={pending} variant="dangerSolid" className="w-full h-11"><LogOut className="size-4" />Check out</Button>
          ) : (
            <Button onClick={doCheckIn} disabled={pending} className="w-full h-11 bg-gradient-to-r from-teal to-green hover:opacity-95"><LogIn className="size-4" />{sessions.length ? "Check in again" : "Check in"}</Button>
          )}
        </div>

        {sessions.length > 0 && (
          <ul className="mt-4 space-y-1.5" aria-label="Today's sessions">
            {sessions.map((x, i) => (
              <li key={x.inAt} className="flex items-center gap-2.5 text-[12.5px]">
                <span className={cn("size-5 rounded-full grid place-items-center text-[10px] font-semibold text-white shrink-0", x.outAt ? "bg-teal" : "bg-orange")}>{i + 1}</span>
                <span className="tabular-nums"><span className="text-green font-medium">In</span> {clock(x.inAt)}</span>
                <span className="text-faint">→</span>
                <span className="tabular-nums">{x.outAt ? <><span className="text-bad font-medium">Out</span> {clock(x.outAt)}</> : <span className="text-orange font-medium">Working…</span>}</span>
                <span className="ml-auto text-muted tabular-nums" suppressHydrationWarning>{hm(Math.max(0, Math.round(((x.outAt ? new Date(x.outAt).getTime() : now ?? Date.now()) - new Date(x.inAt).getTime()) / 60000)))}</span>
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11.5px] text-faint mt-3 flex items-center gap-1"><MapPin className="size-3" />{shift.name} shift · {shift.startTime}–{shift.endTime} · check in and out as often as you need</p>
      </div>
    </div>
  );
}
