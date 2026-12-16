import { describe, expect, it } from "bun:test";
import {
  createAttendanceCorrectionSchema,
  rejectAttendanceCorrectionSchema,
} from "./attendance";

describe("createAttendanceCorrectionSchema", () => {
  it("accepts a valid MISSING_CHECK_OUT request", () => {
    const parsed = createAttendanceCorrectionSchema.safeParse({
      workDate: "2026-12-15",
      correctionType: "MISSING_CHECK_OUT",
      requestedCheckOutTime: "17:30",
      reason: "ลืมสแกนออกงานหลังเลิกงาน",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts a valid EDIT_TIME request with both check-in and check-out", () => {
    const parsed = createAttendanceCorrectionSchema.safeParse({
      workDate: "2026-12-15",
      correctionType: "EDIT_TIME",
      requestedCheckInTime: "08:25",
      requestedCheckOutTime: "17:35",
      reason: "สัญญาณอินเทอร์เน็ตขัดข้องช่วงเช้า",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects when check-out time is earlier than or equal to check-in time", () => {
    const parsed = createAttendanceCorrectionSchema.safeParse({
      workDate: "2026-12-15",
      correctionType: "EDIT_TIME",
      requestedCheckInTime: "17:30",
      requestedCheckOutTime: "08:30",
      reason: "ทดสอบเวลาไม่ถูกต้อง",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects MISSING_CHECK_IN without requestedCheckInTime", () => {
    const parsed = createAttendanceCorrectionSchema.safeParse({
      workDate: "2026-12-15",
      correctionType: "MISSING_CHECK_IN",
      reason: "ลืมสแกนเข้างานตอนเช้า",
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects short reason (< 5 chars)", () => {
    const parsed = createAttendanceCorrectionSchema.safeParse({
      workDate: "2026-12-15",
      correctionType: "MISSING_CHECK_OUT",
      requestedCheckOutTime: "17:30",
      reason: "ลืม",
    });
    expect(parsed.success).toBe(false);
  });

  it("requires rejection comment of at least 3 chars", () => {
    expect(
      rejectAttendanceCorrectionSchema.safeParse({ comment: "no" }).success
    ).toBe(false);
    expect(
      rejectAttendanceCorrectionSchema.safeParse({
        comment: "ไม่พบประวัติการเข้างานในสาขา",
      }).success
    ).toBe(true);
  });
});
