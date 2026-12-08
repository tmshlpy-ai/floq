import { describe, expect, it } from "vitest";
import { csvCell, filterAttemptsByPeriod, isCertificateEligible, percentage, summarizeAttempts, toCsv, scoreFillBlank, isExactOrdering, isExactMultiSelect } from "./learning";
describe("FLOQ learning analytics", () => {
  it("calculates percentages safely", () => {
    expect(percentage(7, 10)).toBe(70);
    expect(percentage(null, 10)).toBeNull();
    expect(percentage(1, 0)).toBeNull();
  });
  it("applies the 60 percent certificate threshold without rounding up", () => {
    expect(isCertificateEligible(6, 10)).toBe(true);
    expect(isCertificateEligible(59, 100)).toBe(false);
    expect(isCertificateEligible(5, 10)).toBe(false);
    expect(isCertificateEligible(null, 10)).toBe(false);
  });
  it("summarizes graded and active attempts", () => {
    expect(summarizeAttempts([
      { score: 8, max_score: 10, status: "graded" },
      { score: 4, max_score: 10, status: "graded" },
      { score: null, max_score: 10, status: "in_progress" },
    ])).toEqual({ total: 3, graded: 2, inProgress: 1, average: 60, best: 80, passed: 1 });
  });
  it("escapes CSV cells and blocks formula injection", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=HYPERLINK(\"https://example.com\")")).toContain("'=HYPERLINK");
    expect(toCsv([["اسم", "نتيجة"], ["طالب", 90]])).toContain('"طالب", "90"'.replace(", ",","));
  });
});

describe("teacher report date filter", () => {
  const now = Date.parse("2026-12-08T12:00:00.000Z");
  const attempts = [
    { id: "recent", submitted_at: "2026-12-01T12:00:00.000Z" },
    { id: "old", submitted_at: "2026-09-01T12:00:00.000Z" },
    { id: "active", submitted_at: null },
  ];
  it("filters the selected rolling window and excludes unsubmitted attempts", () => {
    expect(filterAttemptsByPeriod(attempts, "30", now).map((a) => a.id)).toEqual(["recent"]);
    expect(filterAttemptsByPeriod(attempts, "90", now).map((a) => a.id)).toEqual(["recent"]);
    expect(filterAttemptsByPeriod(attempts, "all", now)).toHaveLength(3);
  });
});

describe("advanced question grading rules", () => {
  it("awards proportional credit for independently correct blanks", () => {
    expect(scoreFillBlank([["Cairo", "القاهرة"], ["Nile"]], ["القاهرة", "wrong"])).toBe(0.5);
    expect(scoreFillBlank([["one"], ["two"]], ["one"])).toBe(0);
    expect(scoreFillBlank([], [])).toBe(0);
  });
  it("requires an exact sequence for ordering questions", () => {
    expect(isExactOrdering(["one", "two", "three"], ["one", "two", "three"])).toBe(true);
    expect(isExactOrdering(["one", "two", "three"], ["three", "two", "one"])).toBe(false);
    expect(isExactOrdering(["one"], ["one"])).toBe(false);
  });
  it("requires exactly the complete correct set for multi-select", () => {
    expect(isExactMultiSelect(["a", "c"], ["c", "a"])).toBe(true);
    expect(isExactMultiSelect(["a", "c"], ["a"])).toBe(false);
    expect(isExactMultiSelect(["a", "c"], ["a", "c", "d"])).toBe(false);
    expect(isExactMultiSelect(["a", "a"], ["a", "a"])).toBe(false);
  });
});
