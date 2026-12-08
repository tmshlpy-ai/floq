export type AttemptSummary = { score: number | null; max_score: number | null; status: string; submitted_at?: string | null };
export function isCertificateEligible(score: number | null, max: number | null): boolean {
  return score !== null && max !== null && max > 0 && score / max >= 0.6;
}
export function percentage(score: number | null, max: number | null): number | null {
  if (score === null || max === null || max <= 0) return null;
  return Math.round((score / max) * 100);
}
export function summarizeAttempts(attempts: AttemptSummary[]) {
  const graded = attempts.filter((a) => a.status === "graded" && percentage(a.score, a.max_score) !== null);
  const values = graded.map((a) => percentage(a.score, a.max_score) as number);
  const average = values.length ? Math.round(values.reduce((sum, n) => sum + n, 0) / values.length) : null;
  return {
    total: attempts.length,
    graded: graded.length,
    inProgress: attempts.filter((a) => a.status === "in_progress").length,
    average,
    best: values.length ? Math.max(...values) : null,
    passed: values.filter((n) => n >= 60).length,
  };
}
export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[\s=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
export function toCsv(rows: unknown[][]): string {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export type ReportPeriod = "all" | "30" | "90";
export function filterAttemptsByPeriod<T extends { submitted_at: string | null }>(
  attempts: T[],
  period: ReportPeriod,
  now = Date.now(),
): T[] {
  if (period === "all") return attempts;
  const cutoff = now - Number(period) * 24 * 60 * 60 * 1000;
  return attempts.filter((attempt) =>
    attempt.submitted_at !== null && new Date(attempt.submitted_at).getTime() >= cutoff
  );
}

export function scoreFillBlank(expected: string[][], actual: string[]): number {
  if (expected.length === 0 || actual.length !== expected.length) return 0;
  const correct = expected.filter((accepted, index) =>
    accepted.some((value) => value.trim().toLocaleLowerCase() === (actual[index] ?? "").trim().toLocaleLowerCase())
  ).length;
  return Math.round((correct / expected.length) * 100) / 100;
}
export function isExactOrdering(expected: string[], actual: string[]): boolean {
  return expected.length >= 2 && expected.length === actual.length && expected.every((value, index) => value === actual[index]);
}
export function isExactMultiSelect(expected: string[], actual: string[]): boolean {
  if (expected.length === 0 || expected.length !== actual.length) return false;
  const expectedSet = new Set(expected);
  return expectedSet.size === expected.length && new Set(actual).size === actual.length && actual.every((value) => expectedSet.has(value));
}
