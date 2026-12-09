export type ExamWindowState = "upcoming" | "open" | "closed";

export function getExamWindowState(
  exam: { starts_at: string | null; ends_at: string | null },
  now = Date.now(),
): ExamWindowState {
  if (exam.starts_at && now < new Date(exam.starts_at).getTime()) return "upcoming";
  if (exam.ends_at && now >= new Date(exam.ends_at).getTime()) return "closed";
  return "open";
}

export function getExamDeadline(
  startedAt: string,
  durationMinutes: number | null,
  scheduledEndAt: string | null,
): number | null {
  const deadlines: number[] = [];
  if (durationMinutes !== null) deadlines.push(new Date(startedAt).getTime() + durationMinutes * 60_000);
  if (scheduledEndAt) deadlines.push(new Date(scheduledEndAt).getTime());
  return deadlines.length ? Math.min(...deadlines) : null;
}
