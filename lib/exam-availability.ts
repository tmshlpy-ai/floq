export type ExamWindowState = "upcoming" | "open" | "closed";

export function getExamWindowState(
  exam: { starts_at: string | null; ends_at: string | null },
  now = Date.now(),
): ExamWindowState {
  if (exam.starts_at && now < new Date(exam.starts_at).getTime()) return "upcoming";
  if (exam.ends_at && now >= new Date(exam.ends_at).getTime()) return "closed";
  return "open";
}
