import { describe, expect, it } from "bun:test";
import {
  calculateAttendanceMetrics,
  enumerateDatesInRange,
  getCurrentPayrollMonth,
  getPayrollCycleRange,
  minutesToHoursDecimal,
} from "./attendance-calc";

describe("Company Attendance Schedule & OT Calculator", () => {
  it("calculates weekday on-time full day with OT starting after 18:00 (30m break 17:30-18:00)", () => {
    // 2026-12-16 is Wednesday
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-16",
      checkInAt: "2026-12-16T08:25:00+07:00",
      checkOutAt: "2026-12-16T20:00:00+07:00",
    });
    expect(res.dayType).toBe("WEEKDAY");
    expect(res.lateMinutes).toBe(0);
    expect(res.earlyLeaveMinutes).toBe(0);
    // 08:30-12:00 (3.5h) + 13:30-17:30 (4.0h) = 7.5h = 450 min
    expect(res.regularMinutes).toBe(450);
    // 18:00-20:00 = 120 min = 2h OT
    expect(res.otMinutes).toBe(120);
    expect(minutesToHoursDecimal(res.regularMinutes)).toBe(7.5);
    expect(minutesToHoursDecimal(res.otMinutes)).toBe(2);
  });

  it("counts 0 OT when checking out during 17:30-18:00 pre-OT break and tracks late minutes", () => {
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-16",
      checkInAt: "2026-12-16T08:47:00+07:00",
      checkOutAt: "2026-12-16T17:50:00+07:00",
    });
    expect(res.lateMinutes).toBe(17);
    expect(res.earlyLeaveMinutes).toBe(0);
    expect(res.regularMinutes).toBe(450 - 17);
    expect(res.otMinutes).toBe(0);
  });

  it("calculates Saturday half-day (08:30-12:00) with lunch 12:00-13:30 and OT starting at 13:30", () => {
    // 2026-12-19 is Saturday
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-19",
      checkInAt: "2026-12-19T08:40:00+07:00",
      checkOutAt: "2026-12-19T17:30:00+07:00",
    });
    expect(res.dayType).toBe("SATURDAY");
    expect(res.lateMinutes).toBe(10);
    expect(res.earlyLeaveMinutes).toBe(0);
    // 08:40-12:00 = 200 min
    expect(res.regularMinutes).toBe(200);
    // 13:30-17:30 = 240 min (4.0h) OT
    expect(res.otMinutes).toBe(240);

    // Leaving during 12:00-13:30 lunch break = 0 OT
    const lunchOut = calculateAttendanceMetrics({
      workDate: "2026-12-19",
      checkInAt: "2026-12-19T08:30:00+07:00",
      checkOutAt: "2026-12-19T13:15:00+07:00",
    });
    expect(lunchOut.otMinutes).toBe(0);
  });

  it("calculates Sunday work as holiday OT without late penalty", () => {
    // 2026-12-20 is Sunday
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-20",
      checkInAt: "2026-12-20T09:00:00+07:00",
      checkOutAt: "2026-12-20T15:30:00+07:00",
    });
    expect(res.dayType).toBe("SUNDAY");
    expect(res.lateMinutes).toBe(0);
    expect(res.regularMinutes).toBe(0);
    // 09:00-15:30 = 390 min minus 90 min lunch (12:00-13:30) = 300 min (5h)
    expect(res.otMinutes).toBe(300);
  });

  it("computes 26th-to-25th HR payroll cycle including year boundary", () => {
    expect(getPayrollCycleRange("2026-12")).toEqual({
      from: "2026-11-26",
      to: "2026-12-25",
    });
    expect(getPayrollCycleRange("2027-01")).toEqual({
      from: "2026-12-26",
      to: "2027-01-25",
    });

    const days = enumerateDatesInRange("2026-11-26", "2026-12-25");
    expect(days.length).toBe(30);
    expect(days[0]).toBe("2026-11-26");
    expect(days[days.length - 1]).toBe("2026-12-25");

    expect(getCurrentPayrollMonth(new Date("2026-12-16T05:00:00Z"))).toBe(
      "2026-12"
    );
    expect(getCurrentPayrollMonth(new Date("2026-12-26T05:00:00Z"))).toBe(
      "2027-01"
    );
  });

  it("FLEXIBLE weekday split-shift (1h work -> 3h rest -> 8h continuous) sums 9h = 8h regular + 1h OT 1.5x", () => {
    // 2026-12-16 is Wednesday
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-16",
      checkInAt: "2026-12-16T09:00:00+07:00",
      checkOutAt: "2026-12-16T21:00:00+07:00",
      workScheduleMode: "FLEXIBLE",
      sessions: [
        {
          clockInAt: "2026-12-16T09:00:00+07:00",
          clockOutAt: "2026-12-16T10:00:00+07:00",
        },
        {
          clockInAt: "2026-12-16T13:00:00+07:00",
          clockOutAt: "2026-12-16T21:00:00+07:00",
        },
      ],
    });
    expect(res.lateMinutes).toBe(0);
    expect(res.totalWorkedMinutes).toBe(540); // 9h
    expect(res.regularMinutes).toBe(480); // 8h
    expect(res.ot15Minutes).toBe(60); // 1h OT 1.5x
    expect(res.holidayBaseOtMinutes).toBe(0);
    expect(res.holidayOt3Minutes).toBe(0);
    expect(res.otMinutes).toBe(60);
  });

  it("FLEXIBLE continuous work across lunch without break credits full duration", () => {
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-16",
      checkInAt: "2026-12-16T10:00:00+07:00",
      checkOutAt: "2026-12-16T19:30:00+07:00",
      workScheduleMode: "FLEXIBLE",
      sessions: [
        {
          clockInAt: "2026-12-16T10:00:00+07:00",
          clockOutAt: "2026-12-16T19:30:00+07:00",
        },
      ],
    });
    // 9.5h continuous = 570 min -> 480 regular + 90 OT 1.5x (no lunch auto-deduction)
    expect(res.totalWorkedMinutes).toBe(570);
    expect(res.regularMinutes).toBe(480);
    expect(res.ot15Minutes).toBe(90);
  });

  it("FLEXIBLE Sunday / Holiday arriving late (11:00-21:00 = 10h) -> 8h Holiday Base + 2h Holiday 3.0x", () => {
    // 2026-12-20 is Sunday
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-20",
      checkInAt: "2026-12-20T11:00:00+07:00",
      checkOutAt: "2026-12-20T21:00:00+07:00",
      workScheduleMode: "FLEXIBLE",
      sessions: [
        {
          clockInAt: "2026-12-20T11:00:00+07:00",
          clockOutAt: "2026-12-20T21:00:00+07:00",
        },
      ],
    });
    expect(res.lateMinutes).toBe(0);
    expect(res.regularMinutes).toBe(0);
    expect(res.holidayBaseOtMinutes).toBe(480); // 8h base
    expect(res.holidayOt3Minutes).toBe(120); // 2h 3.0x
    expect(res.otMinutes).toBe(600);
  });

  it("FLEXIBLE Holiday under 8h (5h worked) gives 5h Holiday Base and 0 Holiday 3.0x", () => {
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-16",
      checkInAt: "2026-12-16T10:00:00+07:00",
      checkOutAt: "2026-12-16T15:00:00+07:00",
      workScheduleMode: "FLEXIBLE",
      isHoliday: true,
      sessions: [
        {
          clockInAt: "2026-12-16T10:00:00+07:00",
          clockOutAt: "2026-12-16T15:00:00+07:00",
        },
      ],
    });
    expect(res.holidayBaseOtMinutes).toBe(300);
    expect(res.holidayOt3Minutes).toBe(0);
    expect(res.otMinutes).toBe(300);
  });

  it("FLEXIBLE Saturday uses 4h (240m) regular threshold before 1.5x OT", () => {
    // 2026-12-19 is Saturday
    const res = calculateAttendanceMetrics({
      workDate: "2026-12-19",
      checkInAt: "2026-12-19T09:00:00+07:00",
      checkOutAt: "2026-12-19T15:00:00+07:00",
      workScheduleMode: "FLEXIBLE",
      sessions: [
        {
          clockInAt: "2026-12-19T09:00:00+07:00",
          clockOutAt: "2026-12-19T15:00:00+07:00",
        },
      ],
    });
    expect(res.regularMinutes).toBe(240); // 4h
    expect(res.ot15Minutes).toBe(120); // 2h OT 1.5x
  });
});
