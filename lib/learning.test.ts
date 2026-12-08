import { describe, expect, it } from "vitest";
import { csvCell, percentage, summarizeAttempts, toCsv } from "./learning";
describe("FLOQ learning analytics", () => {
  it("calculates percentages safely", () => {
    expect(percentage(7, 10)).toBe(70);
    expect(percentage(null, 10)).toBeNull();
    expect(percentage(1, 0)).toBeNull();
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
