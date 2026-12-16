import "server-only";
import { db } from "@/lib/db";
import { hmToMinutes, istMinutes } from "@/lib/dates";

export type ShiftRules = {
  startTime: string; endTime: string; graceMinutes: number; fullDayMinutes: number;
  halfDayMinutes: number; overtimeAfterMin: number; breakMinutes: number; weeklyOffs: number[];
};

const DEFAULT_SHIFT: ShiftRules = { startTime: "09:30", endTime: "18:30", graceMinutes: 15, fullDayMinutes: 480, halfDayMinutes: 240, overtimeAfterMin: 540, breakMinutes: 60, weeklyOffs: [0] };

export async function shiftFor(employeeId: string): Promise<ShiftRules> {
  const e = await db.employee.findUniqueOrThrow({ where: { id: employeeId }, include: { shift: true } });
  return e.shift ?? (await db.shift.findFirst({ where: { isDefault: true } })) ?? DEFAULT_SHIFT;
}

type Punch = { inAt: Date; outAt: Date | null };
const mins = (a: Date, b: Date) => Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));

/**
 * Totals for a day made of several check-in → check-out sessions.
 *  gross     first check-in → last check-out
 *  effective time actually checked in (sum of sessions)
 *  work      hours that count: gross minus breaks, where a long day (over 5h) always
 *            has at least the shift's break deducted — the same rule as a single session.
 */
export function summarise(punches: Punch[], shift: Pick<ShiftRules, "breakMinutes" | "overtimeAfterMin">, now = new Date()) {
  const sorted = [...punches].sort((a, b) => a.inAt.getTime() - b.inAt.getTime());
  const open = sorted.find((p) => !p.outAt) ?? null;
  const closed = sorted.filter((p) => p.outAt) as { inAt: Date; outAt: Date }[];
  const effective = closed.reduce((s, p) => s + mins(p.inAt, p.outAt), 0);
  const firstIn = sorted[0]?.inAt ?? null;
  const lastOut = closed.length ? new Date(Math.max(...closed.map((p) => p.outAt.getTime()))) : null;
  const gross = firstIn && lastOut ? mins(firstIn, lastOut) : 0;
  const gaps = Math.max(0, gross - effective);
  const brk = Math.min(gross, Math.max(gaps, gross > 5 * 60 ? shift.breakMinutes : 0));
  const work = Math.max(0, gross - brk);
  const overtime = Math.max(0, work - (shift.overtimeAfterMin - shift.breakMinutes));
  const live = effective + (open ? mins(open.inAt, now) : 0);
  return { firstIn, lastOut: open ? null : lastOut, open, sessions: sorted.length, effective, gross, breakMinutes: brk, work, overtime, live };
}

/** Recomputes an attendance day from its sessions and saves first-in, last-out, hours and status. */
export async function recomputeDay(attendanceId: string) {
  const a = await db.attendance.findUniqueOrThrow({ where: { id: attendanceId }, include: { punches: true } });
  const shift = await shiftFor(a.employeeId);
  const s = summarise(a.punches, shift);
  const done = !s.open && !!s.lastOut;
  // Finished sessions always count, even while a later session is still open.
  const counted = done ? s : summarise(a.punches.filter((p) => p.outAt), shift);
  let status = a.status;
  if (status !== "PENDING_CORRECTION" && status !== "LEAVE") {
    const base = status === "WFH" ? "WFH" : a.isLate ? "LATE" : "PRESENT";
    status = done && base !== "WFH" && s.work < shift.halfDayMinutes ? "HALF_DAY" : base;
  }
  return db.attendance.update({
    where: { id: a.id },
    data: {
      checkIn: s.firstIn,
      checkOut: s.lastOut,
      breakMinutes: counted.breakMinutes,
      workMinutes: counted.work,
      overtimeMinutes: counted.overtime,
      isEarlyExit: done && s.lastOut ? istMinutes(s.lastOut) < hmToMinutes(shift.endTime) - 10 : false,
      status,
    },
  });
}

/** Replaces a day's sessions with one (used by corrections and HR overrides). */
export async function resetPunches(attendanceId: string, employeeId: string, inAt: Date | null, outAt: Date | null) {
  await db.attendancePunch.deleteMany({ where: { attendanceId } });
  if (inAt) await db.attendancePunch.create({ data: { attendanceId, employeeId, inAt, outAt, source: "CORRECTION" } });
}
