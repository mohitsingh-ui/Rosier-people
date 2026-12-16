import { db } from "@/lib/db";
import { addDays, fmtDate, isoOf, minutesToHM, today } from "@/lib/dates";
import { StatusBadge } from "@/components/ui/badge";
import { DayTimeline, clock, type Session } from "@/components/attendance/timeline";
import { cn } from "@/lib/utils";

/** Keka-style attendance log: one row per day with every check-in → check-out session. */
export async function AttendanceLog({ employeeId, days = 14, shift }: { employeeId: string; days?: number; shift: { startTime: string; endTime: string } }) {
  const end = today();
  const rows = await db.attendance.findMany({
    where: { employeeId, date: { gte: addDays(end, -(days - 1)), lte: end } },
    include: { punches: { orderBy: { inAt: "asc" } } },
    orderBy: { date: "desc" },
  });
  const byDate = new Map(rows.map((r) => [isoOf(r.date), r]));
  const list = Array.from({ length: days }, (_, i) => addDays(end, -i));
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-line">
        <div>
          <h3 className="text-[14.5px] font-semibold">Attendance log</h3>
          <p className="text-[12px] text-muted">Last {days} days · every check-in and check-out</p>
        </div>
        <div className="flex items-center gap-3 text-[11.5px] text-muted">
          <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-gradient-to-r from-teal to-green" />Session</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-brand-100" />Shift</span>
        </div>
      </div>
      <ul className="divide-y divide-line">
        {list.map((d) => {
          const r = byDate.get(isoOf(d));
          const sessions: Session[] = r?.punches.length
            ? r.punches.map((p) => ({ inAt: p.inAt.toISOString(), outAt: p.outAt?.toISOString() ?? null }))
            : r?.checkIn ? [{ inAt: r.checkIn.toISOString(), outAt: r.checkOut?.toISOString() ?? null }] : [];
          const isToday = isoOf(d) === isoOf(end);
          const off = r?.status === "WEEKEND" || r?.status === "HOLIDAY" || (!r && d.getUTCDay() === 0);
          return (
            <li key={isoOf(d)} className={cn("grid grid-cols-[64px_1fr] md:grid-cols-[88px_1fr_190px] gap-x-4 gap-y-2 px-5 py-3 items-center", isToday && "bg-orange-bg/40", off && "bg-soft/50")}>
              <div className="leading-tight">
                <div className={cn("text-[13px] font-semibold", isToday && "text-orange")}>{fmtDate(d, "EEE")}</div>
                <div className="text-[12px] text-muted">{fmtDate(d, "d MMM")}</div>
              </div>
              <div className="min-w-0">
                {sessions.length ? (
                  <>
                    <DayTimeline sessions={sessions} shift={shift} showScale={false} now={isToday ? Date.now() : undefined} />
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-muted tabular-nums">
                      {sessions.map((s, i) => <span key={i}><span className="text-green">●</span> {clock(s.inAt)} – {s.outAt ? clock(s.outAt) : <span className="text-orange">now</span>}</span>)}
                    </div>
                  </>
                ) : (
                  <div className="text-[12.5px] text-faint">{r?.status === "LEAVE" ? "On leave" : r?.status === "HOLIDAY" ? "Holiday" : off ? "Weekly off" : isToday ? "Not checked in yet" : "No check-ins"}</div>
                )}
              </div>
              <div className="col-span-2 md:col-span-1 flex items-center gap-3 md:justify-end">
                {r && r.workMinutes > 0 && (
                  <div className="text-right leading-tight">
                    <div className="text-[13px] font-semibold tabular-nums">{minutesToHM(r.workMinutes)}</div>
                    <div className="text-[11px] text-muted">{sessions.length} session{sessions.length === 1 ? "" : "s"}{r.overtimeMinutes ? ` · +${minutesToHM(r.overtimeMinutes)} OT` : ""}</div>
                  </div>
                )}
                {r ? <StatusBadge status={r.status} /> : !off && !isToday ? <StatusBadge status="ABSENT" label="No record" /> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
