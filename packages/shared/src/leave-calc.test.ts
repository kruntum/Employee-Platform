import { describe, expect, it } from "bun:test";
import {
  calculateLeaveDuration,
  doLeaveIntervalsOverlap,
  prorateLeaveRequestToRange,
} from "./leave-calc";

describe("Phase 6 Leave Duration & Overlap Engine", () => {
  it("counts weekday as 1.0d, Saturday as 0.5d, and excludes Sunday and company holidays", () => {
    // 2026-12-18 (Fri) .. 2026-12-21 (Mon) with Mon as a company holiday
    const holidays = new Map<string, string>([["2026-12-21", "Company Holiday"]]);
    const res = calculateLeaveDuration({
      durationType: "FULL_DAY",
      startDate: "2026-12-18",
      endDate: "2026-12-21",
      holidays,
    });

    // Fri (1.0) + Sat (0.5) + Sun (0) + Mon Holiday (0) = 1.5 days
    expect(res.totalDays).toBe(1.5);
    expect(res.totalMinutes).toBe(450 + 210);
    expect(res.workdaysCount).toBe(2);
    expect(res.excludedDaysCount).toBe(2);
    expect(res.breakdown.find((b) => b.date === "2026-12-20")?.excludedReason).toBe(
      "SUNDAY"
    );
    expect(res.breakdown.find((b) => b.date === "2026-12-21")?.excludedReason).toBe(
      "HOLIDAY"
    );
  });

  it("handles half-day on weekdays and rejects afternoon half-day on Saturday", () => {
    const weekdayMorning = calculateLeaveDuration({
      durationType: "HALF_DAY",
      startDate: "2026-12-16",
      endDate: "2026-12-16",
      halfDayPeriod: "MORNING",
    });
    expect(weekdayMorning.totalDays).toBe(0.5);
    expect(weekdayMorning.totalMinutes).toBe(225);

    const satMorning = calculateLeaveDuration({
      durationType: "HALF_DAY",
      startDate: "2026-12-19",
      endDate: "2026-12-19",
      halfDayPeriod: "MORNING",
    });
    expect(satMorning.totalDays).toBe(0.5);
    expect(satMorning.totalMinutes).toBe(210);

    expect(() =>
      calculateLeaveDuration({
        durationType: "HALF_DAY",
        startDate: "2026-12-19",
        endDate: "2026-12-19",
        halfDayPeriod: "AFTERNOON",
      })
    ).toThrow();
  });

  it("calculates hourly leave excluding lunch break (12:00-13:30)", () => {
    // 10:30-14:30 = 240 min minus 90 min lunch = 150 min (2.5h) -> 150/450 = 0.33d
    const res = calculateLeaveDuration({
      durationType: "HOURLY",
      startDate: "2026-12-16",
      endDate: "2026-12-16",
      startTime: "10:30",
      endTime: "14:30",
    });
    expect(res.totalMinutes).toBe(150);
    expect(res.totalDays).toBe(0.33);
  });

  it("accurately detects overlapping vs non-overlapping leave intervals", () => {
    // Morning + Afternoon on same day -> NO overlap
    expect(
      doLeaveIntervalsOverlap(
        {
          durationType: "HALF_DAY",
          startDate: "2026-12-16",
          endDate: "2026-12-16",
          halfDayPeriod: "MORNING",
        },
        {
          durationType: "HALF_DAY",
          startDate: "2026-12-16",
          endDate: "2026-12-16",
          halfDayPeriod: "AFTERNOON",
        }
      )
    ).toBe(false);

    // Morning + overlapping hourly 10:00-11:30 -> OVERLAP
    expect(
      doLeaveIntervalsOverlap(
        {
          durationType: "HALF_DAY",
          startDate: "2026-12-16",
          endDate: "2026-12-16",
          halfDayPeriod: "MORNING",
        },
        {
          durationType: "HOURLY",
          startDate: "2026-12-16",
          endDate: "2026-12-16",
          startTime: "10:00",
          endTime: "11:30",
        }
      )
    ).toBe(true);

    // Full-day range overlapping single day -> OVERLAP
    expect(
      doLeaveIntervalsOverlap(
        {
          durationType: "FULL_DAY",
          startDate: "2026-12-15",
          endDate: "2026-12-18",
        },
        {
          durationType: "HALF_DAY",
          startDate: "2026-12-17",
          endDate: "2026-12-17",
          halfDayPeriod: "AFTERNOON",
        }
      )
    ).toBe(true);
  });

  it("prorates cross-cutoff multi-day leave across 25th payroll boundary (Sat=0.5d, Sun=0d)", () => {
    // 2026-12-24 (Thu, 1.0d) + 2026-12-25 (Fri, 1.0d) + 2026-12-26 (Sat, 0.5d) + 2026-12-27 (Sun, 0d) = 2.5d total
    const decPart = prorateLeaveRequestToRange({
      durationType: "FULL_DAY",
      startDate: "2026-12-24",
      endDate: "2026-12-27",
      totalDays: 2.5,
      totalMinutes: 1110,
      rangeFrom: "2026-11-26",
      rangeTo: "2026-12-25",
    });
    expect(decPart.isProrated).toBe(true);
    expect(decPart.days).toBe(2);
    expect(decPart.minutes).toBe(900);

    const janPart = prorateLeaveRequestToRange({
      durationType: "FULL_DAY",
      startDate: "2026-12-24",
      endDate: "2026-12-27",
      totalDays: 2.5,
      totalMinutes: 1110,
      rangeFrom: "2026-12-26",
      rangeTo: "2027-01-25",
    });
    expect(janPart.isProrated).toBe(true);
    expect(janPart.days).toBe(0.5); // Sat 26th = 0.5d, Sun 27th = 0d
    expect(janPart.minutes).toBe(210);
  });
});
