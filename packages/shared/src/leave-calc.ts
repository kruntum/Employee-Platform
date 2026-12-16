import { enumerateDatesInRange, getWorkDateDayType } from "./attendance-calc";

export type LeaveDurationType = "FULL_DAY" | "HALF_DAY" | "HOURLY";
export type HalfDayPeriod = "MORNING" | "AFTERNOON";

export const STANDARD_WORKDAY_MINUTES = 450; // Mon–Fri: 08:30–12:00 (210) + 13:30–17:30 (240)
export const SATURDAY_WORKDAY_MINUTES = 210; // Sat: 08:30–12:00 (210) = 0.5 day
export const HALF_DAY_WEEKDAY_MINUTES = 225; // 0.5 of 450 min

const WORK_START = 8 * 60 + 30; // 08:30
const LUNCH_START = 12 * 60; // 12:00
const LUNCH_END = 13 * 60 + 30; // 13:30
const WEEKDAY_END = 17 * 60 + 30; // 17:30
const SAT_END = 12 * 60; // 12:00

export interface LeaveDayBreakdownItem {
  date: string;
  dayType: "WEEKDAY" | "SATURDAY" | "SUNDAY";
  counted: boolean;
  days: number;
  minutes: number;
  excludedReason: "SUNDAY" | "HOLIDAY" | null;
  holidayName?: string | null;
}

export interface LeaveDurationCalculation {
  totalDays: number;
  totalMinutes: number;
  workdaysCount: number;
  excludedDaysCount: number;
  breakdown: LeaveDayBreakdownItem[];
}

function parseHhMm(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) {
    throw new Error(`Invalid time format "${value}" (expected HH:mm)`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

function overlapMinutes(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

export function roundDays(days: number): number {
  return Math.round(days * 100) / 100;
}

/**
 * Calculates exact leave duration (days & minutes) aligned with company schedule:
 * - Mon–Fri: 08:30–17:30 (lunch 12:00–13:30) -> 1.0 day (450 min)
 * - Saturday: 08:30–12:00 -> 0.5 day (210 min)
 * - Sunday & company holidays -> 0 day (excluded)
 */
export function calculateLeaveDuration(params: {
  durationType: LeaveDurationType;
  startDate: string;
  endDate: string;
  halfDayPeriod?: HalfDayPeriod | null;
  startTime?: string | null;
  endTime?: string | null;
  holidays?: Map<string, string>; // YYYY-MM-DD -> holiday name
}): LeaveDurationCalculation {
  const holidays = params.holidays ?? new Map<string, string>();

  if (params.startDate > params.endDate) {
    throw new Error("Start date must be on or before end date");
  }

  if (params.durationType === "FULL_DAY") {
    const dates = enumerateDatesInRange(params.startDate, params.endDate);
    if (dates.length === 0) {
      throw new Error("Invalid date range");
    }

    let totalDays = 0;
    let totalMinutes = 0;
    let workdaysCount = 0;
    let excludedDaysCount = 0;
    const breakdown: LeaveDayBreakdownItem[] = [];

    for (const date of dates) {
      const dayType = getWorkDateDayType(date);
      const holidayName = holidays.get(date) ?? null;

      if (dayType === "SUNDAY") {
        excludedDaysCount += 1;
        breakdown.push({
          date,
          dayType,
          counted: false,
          days: 0,
          minutes: 0,
          excludedReason: "SUNDAY",
          holidayName: null,
        });
        continue;
      }

      if (holidayName) {
        excludedDaysCount += 1;
        breakdown.push({
          date,
          dayType,
          counted: false,
          days: 0,
          minutes: 0,
          excludedReason: "HOLIDAY",
          holidayName,
        });
        continue;
      }

      const days = dayType === "SATURDAY" ? 0.5 : 1.0;
      const minutes =
        dayType === "SATURDAY"
          ? SATURDAY_WORKDAY_MINUTES
          : STANDARD_WORKDAY_MINUTES;

      totalDays = roundDays(totalDays + days);
      totalMinutes += minutes;
      workdaysCount += 1;
      breakdown.push({
        date,
        dayType,
        counted: true,
        days,
        minutes,
        excludedReason: null,
        holidayName: null,
      });
    }

    if (totalMinutes <= 0) {
      throw new Error(
        "ช่วงวันที่ที่เลือกไม่มีวันทำงาน (เป็นวันหยุดทั้งหมด) กรุณาเลือกวันทำงาน"
      );
    }

    return {
      totalDays,
      totalMinutes,
      workdaysCount,
      excludedDaysCount,
      breakdown,
    };
  }

  // HALF_DAY and HOURLY require single date
  if (params.startDate !== params.endDate) {
    throw new Error("Half-day and hourly leave must be on a single date");
  }

  const date = params.startDate;
  const dayType = getWorkDateDayType(date);
  const holidayName = holidays.get(date) ?? null;

  if (dayType === "SUNDAY" || holidayName) {
    throw new Error("ไม่สามารถยื่นลาในวันอาทิตย์หรือวันหยุดบริษัทได้");
  }

  if (params.durationType === "HALF_DAY") {
    if (!params.halfDayPeriod) {
      throw new Error("กรุณาเลือกช่วงเวลาครึ่งวัน (เช้า หรือ บ่าย)");
    }
    if (dayType === "SATURDAY" && params.halfDayPeriod === "AFTERNOON") {
      throw new Error("วันเสาร์ทำงานเฉพาะช่วงเช้า (08:30–12:00) ไม่สามารถลาครึ่งบ่ายได้");
    }

    const minutes =
      dayType === "SATURDAY"
        ? SATURDAY_WORKDAY_MINUTES
        : HALF_DAY_WEEKDAY_MINUTES;

    return {
      totalDays: 0.5,
      totalMinutes: minutes,
      workdaysCount: 1,
      excludedDaysCount: 0,
      breakdown: [
        {
          date,
          dayType,
          counted: true,
          days: 0.5,
          minutes,
          excludedReason: null,
          holidayName: null,
        },
      ],
    };
  }

  // HOURLY
  if (!params.startTime || !params.endTime) {
    throw new Error("กรุณาระบุเวลาเริ่มต้นและเวลาสิ้นสุดสำหรับการลารายชั่วโมง");
  }

  const sMin = parseHhMm(params.startTime);
  const eMin = parseHhMm(params.endTime);
  const maxEnd = dayType === "SATURDAY" ? SAT_END : WEEKDAY_END;

  if (eMin <= sMin) {
    throw new Error("เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น");
  }
  if (sMin < WORK_START || eMin > maxEnd) {
    throw new Error(
      dayType === "SATURDAY"
        ? "เวลาลารายชั่วโมงวันเสาร์ต้องอยู่ระหว่าง 08:30 – 12:00"
        : "เวลาลารายชั่วโมงต้องอยู่ระหว่าง 08:30 – 17:30"
    );
  }

  const lunchOverlap =
    dayType === "WEEKDAY"
      ? overlapMinutes(sMin, eMin, LUNCH_START, LUNCH_END)
      : 0;
  const totalMinutes = eMin - sMin - lunchOverlap;

  if (totalMinutes <= 0) {
    throw new Error("ช่วงเวลาที่เลือกตรงกับเวลาพักเที่ยงทั้งหมด");
  }

  const totalDays = roundDays(totalMinutes / STANDARD_WORKDAY_MINUTES);

  return {
    totalDays,
    totalMinutes,
    workdaysCount: 1,
    excludedDaysCount: 0,
    breakdown: [
      {
        date,
        dayType,
        counted: true,
        days: totalDays,
        minutes: totalMinutes,
        excludedReason: null,
        holidayName: null,
      },
    ],
  };
}

export interface LeaveIntervalLike {
  durationType: LeaveDurationType;
  startDate: string;
  endDate: string;
  halfDayPeriod?: HalfDayPeriod | null;
  startTime?: string | null;
  endTime?: string | null;
}

function getEffectiveTimeWindow(item: LeaveIntervalLike): [number, number] {
  if (item.durationType === "FULL_DAY") return [WORK_START, WEEKDAY_END];
  if (item.durationType === "HALF_DAY") {
    return item.halfDayPeriod === "AFTERNOON"
      ? [LUNCH_END, WEEKDAY_END]
      : [WORK_START, LUNCH_START];
  }
  return [
    item.startTime ? parseHhMm(item.startTime) : WORK_START,
    item.endTime ? parseHhMm(item.endTime) : WEEKDAY_END,
  ];
}

/**
 * Checks whether two leave requests overlap in both date and time-of-day.
 */
export function doLeaveIntervalsOverlap(
  a: LeaveIntervalLike,
  b: LeaveIntervalLike
): boolean {
  // Date range disjoint check
  if (a.endDate < b.startDate || b.endDate < a.startDate) {
    return false;
  }

  // If either is FULL_DAY, any date overlap is an overlap
  if (a.durationType === "FULL_DAY" || b.durationType === "FULL_DAY") {
    return true;
  }

  // Both are single-day partial leaves on the same date -> compare time windows
  const [aStart, aEnd] = getEffectiveTimeWindow(a);
  const [bStart, bEnd] = getEffectiveTimeWindow(b);
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Prorates a leave request to the portion falling within [rangeFrom, rangeTo].
 * Handles cross-cutoff multi-day leaves (e.g. 24-27 Dec split at the 25th)
 * using the company schedule: Mon-Fri = 1.0d (450m), Sat = 0.5d (210m), Sun & holidays = 0.
 */
export function prorateLeaveRequestToRange(params: {
  durationType: LeaveDurationType;
  startDate: string;
  endDate: string;
  totalDays: number;
  totalMinutes: number;
  rangeFrom: string;
  rangeTo: string;
  holidays?: Map<string, string>;
}): { days: number; minutes: number; isProrated: boolean } {
  const {
    durationType,
    startDate,
    endDate,
    totalDays,
    totalMinutes,
    rangeFrom,
    rangeTo,
    holidays,
  } = params;

  // Completely outside range
  if (endDate < rangeFrom || startDate > rangeTo) {
    return { days: 0, minutes: 0, isProrated: false };
  }

  // Single-day HALF_DAY or HOURLY falls entirely in range
  if (durationType !== "FULL_DAY") {
    return { days: totalDays, minutes: totalMinutes, isProrated: false };
  }

  // Entire FULL_DAY range fits inside [rangeFrom, rangeTo]
  if (startDate >= rangeFrom && endDate <= rangeTo) {
    return { days: totalDays, minutes: totalMinutes, isProrated: false };
  }

  // Cross-cutoff FULL_DAY -> calculate exact dates inside [clampedStart, clampedEnd]
  const clampedStart = startDate > rangeFrom ? startDate : rangeFrom;
  const clampedEnd = endDate < rangeTo ? endDate : rangeTo;
  const dates = enumerateDatesInRange(clampedStart, clampedEnd);
  const holidayMap = holidays ?? new Map<string, string>();

  let days = 0;
  let minutes = 0;
  for (const date of dates) {
    const dayType = getWorkDateDayType(date);
    if (dayType === "SUNDAY" || holidayMap.has(date)) continue;
    if (dayType === "SATURDAY") {
      days = roundDays(days + 0.5);
      minutes += SATURDAY_WORKDAY_MINUTES;
    } else {
      days = roundDays(days + 1.0);
      minutes += STANDARD_WORKDAY_MINUTES;
    }
  }

  return { days, minutes, isProrated: true };
}
