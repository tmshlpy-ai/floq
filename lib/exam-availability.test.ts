import { describe, expect, it } from "vitest";
import { getExamWindowState } from "./exam-availability";

const start = "2026-12-09T10:00:00.000Z";
const end = "2026-12-09T11:00:00.000Z";

describe("scheduled exam availability", () => {
  it("keeps an exam closed before its opening time", () => {
    expect(getExamWindowState({ starts_at: start, ends_at: end }, Date.parse("2026-12-09T09:59:59Z"))).toBe("upcoming");
  });
  it("opens an exam inside its published window", () => {
    expect(getExamWindowState({ starts_at: start, ends_at: end }, Date.parse("2026-12-09T10:30:00Z"))).toBe("open");
  });
  it("closes an exam at its closing boundary", () => {
    expect(getExamWindowState({ starts_at: start, ends_at: end }, Date.parse(end))).toBe("closed");
  });
  it("treats exams without a schedule as open", () => {
    expect(getExamWindowState({ starts_at: null, ends_at: null })).toBe("open");
  });
});
