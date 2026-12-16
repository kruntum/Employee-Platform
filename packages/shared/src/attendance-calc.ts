/**
 * Company Attendance Schedule & Calculation Rules (Asia/Bangkok UTC+7)
 *
 * - Monday–Friday:
 *   - Start: 08:30 (late counted in minutes after 08:30)
 *   - Lunch break: 12:00 – 13:30 (90 min)
 *   - Regular end: 17:30 (max regular = 7.5h = 450 min)
 *   - Pre-OT break: 17:30 – 18:00 (30 min)
 *   - OT starts: 18:00
 *
 * - Saturday (Half-day):
 *   - Start: 08:30 (late counted in minutes after 08:30)
 *   - Regular end: 12:00 (max regular = 3.5h = 210 min)
 *   - Lunch break before OT: 12:00 – 13:30 (90 min)
 *   - OT starts: 13:30
 *
 * - Sunday (Weekly holiday):
 *   - Not counted as late; all worked minutes (minus 12:00–13:30 lunch overlap) count as OT.
 */

export type WorkDayType = "WEEKDAY" | "SATURDAY" | "SUNDAY";
export type WorkScheduleMode = "STANDARD" | "FLEXIBLE";

export interface OtPolicyConfig {
  flexWeekdayRegularMinutes: number; // default 480 (8h)
  flexSaturdayRegularMinutes: number; // default 240 (4h)
  flexHolidayBaseMinutes: number; // default 480 (8h)
  otRateWeekday: number; // default 1.5
  otRateHolidayBase: number; // default 1.0 (monthly) or 2.0 (daily)
  otRateHolidayOvertime: number; // default 3.0
}

export const DEFAULT_OT_POLICY: OtPolicyConfig = {
  flexWeekdayRegularMinutes: 480,
  flexSaturdayRegularMinutes: 240,
  flexHolidayBaseMinutes: 480,
  otRateWeekday: 1.5,
  otRateHolidayBase: 1.0,
  otRateHolidayOvertime: 3.0,
};

export interface SessionInterval {
  clockInAt: string;
  clockOutAt: string | null;
  durationMinutes?: number | null;
}

export interface AttendanceMetrics {
  dayType: WorkDayType;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  regularMinutes: number;
  otMinutes: number; // Total OT across all tiers (ot15 + holidayBaseOt + holidayOt3)
  ot15Minutes: number; // Normal workday / Saturday OT (1.5x)
  holidayBaseOtMinutes: number; // Sunday / Company holiday first 8h (1.0x or 2.0x)
  holidayOt3Minutes: number; // Sunday / Company holiday beyond 8h (3.0x)
  totalWorkedMinutes: number;
}

const WORK_START_MIN = 8 * 60 + 30; // 08:30 = 510
const LUNCH_START_MIN = 12 * 60; // 12:00 = 720
const LUNCH_END_MIN = 13 * 60 + 30; // 13:30 = 810
const WEEKDAY_END_MIN = 17 * 60 + 30; // 17:30 = 1050
const WEEKDAY_OT_START_MIN = 18 * 60; // 18:00 = 1080
const SAT_END_MIN = 12 * 60; // 12:00 = 720
const SAT_OT_START_MIN = 13 * 60 + 30; // 13:30 = 810 (lunch break 12:00-13:30)

function overlapMinutes(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  const start = Math.max(aStart, bStart);
  const end = Math.min(aEnd, bEnd);
  return Math.max(0, end - start);
}

/**
 * Extracts day-of-week (0 = Sun .. 6 = Sat) from a YYYY-MM-DD workDate string.
 */
export function getWorkDateDayType(workDate: string): WorkDayType {
  const [y, m, d] = workDate.split("-").map(Number);
  if (!y || !m || !d) return "WEEKDAY";
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dow === 0) return "SUNDAY";
  if (dow === 6) return "SATURDAY";
  return "WEEKDAY";
}

/**
 * Converts an ISO timestamp into minutes since 00:00 in Asia/Bangkok (UTC+7).
 * If checkout occurs past midnight on the next Bangkok calendar day, adds +1440 min.
 */
export function toBangkokMinutesOfDay(isoTimestamp: string, workDate: string): number {
  const date = new Date(isoTimestamp);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const localDate = `${String(get("year")).padStart(4, "0")}-${String(
    get("month")
  ).padStart(2, "0")}-${String(get("day")).padStart(2, "0")}`;

  const hour = get("hour") === 24 ? 0 : get("hour");
  const minute = get("minute");
  let totalMin = hour * 60 + minute;

  if (localDate > workDate) {
    totalMin += 24 * 60;
  }

  return totalMin;
}

function computeSessionMinutes(
  sessions: readonly SessionInterval[],
  workDate: string
): number {
  let total = 0;
  for (const s of sessions) {
    if (typeof s.durationMinutes === "number" && s.durationMinutes >= 0) {
      total += s.durationMinutes;
      continue;
    }
    if (!s.clockOutAt) continue;
    const inMs = new Date(s.clockInAt).getTime();
    const outMs = new Date(s.clockOutAt).getTime();
    if (!Number.isNaN(inMs) && !Number.isNaN(outMs) && outMs > inMs) {
      total += Math.floor((outMs - inMs) / 60_000);
    } else {
      const inMin = toBangkokMinutesOfDay(s.clockInAt, workDate);
      const outMin = toBangkokMinutesOfDay(s.clockOutAt, workDate);
      if (outMin > inMin) total += outMin - inMin;
    }
  }
  return total;
}

export function calculateAttendanceMetrics(params: {
  workDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workScheduleMode?: WorkScheduleMode;
  sessions?: readonly SessionInterval[];
  isHoliday?: boolean;
  otPolicy?: Partial<OtPolicyConfig>;
}): AttendanceMetrics {
  const dayType = getWorkDateDayType(params.workDate);
  const mode: WorkScheduleMode = params.workScheduleMode ?? "STANDARD";
  const policy: OtPolicyConfig = { ...DEFAULT_OT_POLICY, ...params.otPolicy };
  const isHolidayDay = Boolean(params.isHoliday) || dayType === "SUNDAY";

  const zero: AttendanceMetrics = {
    dayType,
    lateMinutes: 0,
    earlyLeaveMinutes: 0,
    regularMinutes: 0,
    otMinutes: 0,
    ot15Minutes: 0,
    holidayBaseOtMinutes: 0,
    holidayOt3Minutes: 0,
    totalWorkedMinutes: 0,
  };

  // ---- FLEXIBLE / SPLIT-SHIFT MODE ----
  if (mode === "FLEXIBLE") {
    let totalWorkedMinutes = 0;
    if (params.sessions && params.sessions.length > 0) {
      totalWorkedMinutes = computeSessionMinutes(params.sessions, params.workDate);
    } else if (params.checkInAt && params.checkOutAt) {
      const inMs = new Date(params.checkInAt).getTime();
      const outMs = new Date(params.checkOutAt).getTime();
      if (!Number.isNaN(inMs) && !Number.isNaN(outMs) && outMs > inMs) {
        totalWorkedMinutes = Math.floor((outMs - inMs) / 60_000);
      }
    }

    if (totalWorkedMinutes <= 0) return zero;

    if (isHolidayDay) {
      const holidayBaseOtMinutes = Math.min(
        totalWorkedMinutes,
        policy.flexHolidayBaseMinutes
      );
      const holidayOt3Minutes = Math.max(
        0,
        totalWorkedMinutes - policy.flexHolidayBaseMinutes
      );
      const otMinutes = holidayBaseOtMinutes + holidayOt3Minutes;
      return {
        dayType,
        lateMinutes: 0,
        earlyLeaveMinutes: 0,
        regularMinutes: 0,
        otMinutes,
        ot15Minutes: 0,
        holidayBaseOtMinutes,
        holidayOt3Minutes,
        totalWorkedMinutes,
      };
    }

    const regularThreshold =
      dayType === "SATURDAY"
        ? policy.flexSaturdayRegularMinutes
        : policy.flexWeekdayRegularMinutes;
    const regularMinutes = Math.min(totalWorkedMinutes, regularThreshold);
    const ot15Minutes = Math.max(0, totalWorkedMinutes - regularThreshold);
    return {
      dayType,
      lateMinutes: 0,
      earlyLeaveMinutes: 0,
      regularMinutes,
      otMinutes: ot15Minutes,
      ot15Minutes,
      holidayBaseOtMinutes: 0,
      holidayOt3Minutes: 0,
      totalWorkedMinutes,
    };
  }

  // ---- STANDARD OFFICE MODE (08:30-17:30 / Sat 08:30-12:00) ----
  if (!params.checkInAt) {
    return zero;
  }

  const inMin = toBangkokMinutesOfDay(params.checkInAt, params.workDate);
  const lateMinutes = isHolidayDay ? 0 : Math.max(0, inMin - WORK_START_MIN);

  if (!params.checkOutAt) {
    return { ...zero, lateMinutes };
  }

  const outMin = toBangkokMinutesOfDay(params.checkOutAt, params.workDate);
  if (outMin <= inMin) {
    return { ...zero, lateMinutes };
  }

  if (isHolidayDay) {
    const lunchDeduct = overlapMinutes(inMin, outMin, LUNCH_START_MIN, LUNCH_END_MIN);
    const totalHolidayMin = Math.max(0, outMin - inMin - lunchDeduct);
    const holidayBaseOtMinutes = Math.min(
      totalHolidayMin,
      policy.flexHolidayBaseMinutes
    );
    const holidayOt3Minutes = Math.max(
      0,
      totalHolidayMin - policy.flexHolidayBaseMinutes
    );
    return {
      dayType,
      lateMinutes: 0,
      earlyLeaveMinutes: 0,
      regularMinutes: 0,
      otMinutes: totalHolidayMin,
      ot15Minutes: 0,
      holidayBaseOtMinutes,
      holidayOt3Minutes,
      totalWorkedMinutes: totalHolidayMin,
    };
  }

  if (dayType === "SATURDAY") {
    const regStart = Math.max(inMin, WORK_START_MIN);
    const regEnd = Math.min(outMin, SAT_END_MIN);
    const regularMinutes = Math.max(0, regEnd - regStart);
    const earlyLeaveMinutes = Math.max(0, SAT_END_MIN - outMin);
    const otStart = Math.max(inMin, SAT_OT_START_MIN);
    const ot15Minutes = Math.max(0, outMin - otStart);
    return {
      dayType,
      lateMinutes,
      earlyLeaveMinutes,
      regularMinutes,
      otMinutes: ot15Minutes,
      ot15Minutes,
      holidayBaseOtMinutes: 0,
      holidayOt3Minutes: 0,
      totalWorkedMinutes: regularMinutes + ot15Minutes,
    };
  }

  // WEEKDAY (Mon–Fri)
  const regStart = Math.max(inMin, WORK_START_MIN);
  const regEnd = Math.min(outMin, WEEKDAY_END_MIN);
  const rawRegular = Math.max(0, regEnd - regStart);
  const lunchDeduct =
    rawRegular > 0
      ? overlapMinutes(regStart, regEnd, LUNCH_START_MIN, LUNCH_END_MIN)
      : 0;
  const regularMinutes = Math.max(0, rawRegular - lunchDeduct);
  const earlyLeaveMinutes = Math.max(0, WEEKDAY_END_MIN - outMin);
  const otStart = Math.max(inMin, WEEKDAY_OT_START_MIN);
  const ot15Minutes = Math.max(0, outMin - otStart);

  return {
    dayType,
    lateMinutes,
    earlyLeaveMinutes,
    regularMinutes,
    otMinutes: ot15Minutes,
    ot15Minutes,
    holidayBaseOtMinutes: 0,
    holidayOt3Minutes: 0,
    totalWorkedMinutes: regularMinutes + ot15Minutes,
  };
}

export function minutesToHoursDecimal(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}

/**
 * Returns the HR payroll cycle date range for a given YYYY-MM label,
 * cutting off on the 25th of the selected month (26th of previous month -> 25th of selected month).
 * Example: "2026-12" -> { from: "2026-11-26", to: "2026-12-25" }
 * Example: "2027-01" -> { from: "2026-12-26", to: "2027-01-25" }
 */
export function getPayrollCycleRange(
  yearMonth: string,
  cutoffDay = 25
): { from: string; to: string } {
  const [y, m] = yearMonth.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) {
    throw new Error(`Invalid yearMonth: ${yearMonth}`);
  }
  const prevYear = m === 1 ? y - 1 : y;
  const prevMonth = m === 1 ? 12 : m - 1;
  const startDay = cutoffDay + 1;

  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    from: `${prevYear}-${pad(prevMonth)}-${pad(startDay)}`,
    to: `${y}-${pad(m)}-${pad(cutoffDay)}`,
  };
}

/**
 * Returns the active HR payroll YYYY-MM for a given date (Asia/Bangkok).
 * On or before the 25th -> current month; after the 25th -> next month.
 */
export function getCurrentPayrollMonth(
  now: Date = new Date(),
  cutoffDay = 25
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const y = Number(parts.find((p) => p.type === "year")?.value ?? 2026);
  const m = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  const d = Number(parts.find((p) => p.type === "day")?.value ?? 1);

  const targetYear = d > cutoffDay && m === 12 ? y + 1 : y;
  const targetMonth = d > cutoffDay ? (m === 12 ? 1 : m + 1) : m;
  return `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
}

/**
 * Enumerates every calendar date (YYYY-MM-DD) inclusively from `from` to `to`.
 */
export function enumerateDatesInRange(from: string, to: string): string[] {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return [];

  const start = new Date(Date.UTC(fy, fm - 1, fd));
  const end = new Date(Date.UTC(ty, tm - 1, td));
  const out: string[] = [];

  for (
    let cur = new Date(start);
    cur <= end && out.length < 400;
    cur.setUTCDate(cur.getUTCDate() + 1)
  ) {
    const y = cur.getUTCFullYear();
    const m = String(cur.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cur.getUTCDate()).padStart(2, "0");
    out.push(`${y}-${m}-${d}`);
  }
  return out;
}
