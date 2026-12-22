// The numbers and the findings in the report.

import { WARNING_LABELS, WARNING_TYPES } from "@/guard/warningTypes";
import type { Student } from "./Progress";

const MINUTE = 60_000;

export interface Bin {
  label: string;
  count: number;
}
export interface QuestionStats {
  id: string;
  solved: number;
  /** Has code of their own, but not solved. */
  started: number;
  untouched: number;
  /** Everyone who had this question. */
  students: number;
}

export type Outcome = "solved" | "started" | "untouched";

export function outcome({ details }: Student, id: string): Outcome {
  const score = details.scores[id];
  const status = details.status[id];
  if (score ? score.passed === score.total : status === "solved") return "solved";
  return status ? "started" : "untouched";
}

/** null until they finish. */
export const minutesTaken = ({ row }: Student) =>
  row.finishedAt ? Math.max(0, Date.parse(row.finishedAt) - Date.parse(row.startedAt)) / MINUTE : null;

/** null until the test is marked. */
export function testsPassed({ details }: Student): { passed: number; total: number } | null {
  const scores = Object.values(details.scores);
  if (scores.length === 0) return null;
  return { passed: scores.reduce((n, s) => n + s.passed, 0), total: scores.reduce((n, s) => n + s.total, 0) };
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** How many students solved 0, 1, 2 and so on. Grouped when there are many questions. */
export function solvedBins(students: Student[]): Bin[] {
  const total = Math.max(0, ...students.map((s) => s.row.total));
  const step = Math.ceil((total + 1) / 12);
  return Array.from({ length: Math.ceil((total + 1) / step) }, (_, i) => {
    const from = i * step;
    const to = Math.min(total, from + step - 1);
    return { label: from === to ? `${from}` : `${from}–${to}`, count: students.filter((s) => s.row.solved >= from && s.row.solved <= to).length };
  });
}

/** From the quickest student's group to the slowest's. */
export function timeBins(students: Student[]): Bin[] {
  const times = students.map(minutesTaken).filter((m) => m !== null);
  if (times.length === 0) return [];
  const [low, high] = [Math.min(...times), Math.max(...times)];
  const step = [5, 10, 15, 20, 30, 60, 120].find((s) => Math.floor(high / s) - Math.floor(low / s) < 6) ?? 240;
  const first = Math.floor(low / step);
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => {
    const from = (first + i) * step;
    return { label: `${from}–${from + step}`, count: times.filter((m) => m >= from && m < from + step).length };
  });
}

/** Hardest first. */
export function questionStats(students: Student[]): QuestionStats[] {
  const ids = [...new Set(students.flatMap((s) => s.details.order))];
  const share = (q: QuestionStats) => q.solved / q.students;
  return ids
    .map((id) => {
      const had = students.filter((s) => s.details.order.includes(id)).map((s) => outcome(s, id));
      const count = (o: Outcome) => had.filter((x) => x === o).length;
      return { id, solved: count("solved"), started: count("started"), untouched: count("untouched"), students: had.length };
    })
    .sort((a, b) => share(a) - share(b) || b.started - a.started || a.id.localeCompare(b.id));
}

/** How many students had each kind of warning, most first. */
export const warningBins = (students: Student[]): Bin[] =>
  WARNING_TYPES.map((type) => ({ label: WARNING_LABELS[type], count: students.filter((s) => s.details.warnings[type] > 0).length })).sort(
    (a, b) => b.count - a.count,
  );

/** Best first: questions solved, then tests passed, then time. */
export const ranked = (students: Student[]) =>
  [...students].sort(
    (a, b) =>
      b.row.solved - a.row.solved ||
      (testsPassed(b)?.passed ?? 0) - (testsPassed(a)?.passed ?? 0) ||
      (minutesTaken(a) ?? Infinity) - (minutesTaken(b) ?? Infinity) ||
      a.row.roll.localeCompare(b.row.roll, undefined, { numeric: true }),
  );

/** What stands out about one student. Facts only: why is for staff to judge. */
export function notes(student: Student): string[] {
  const { row, details, now } = student;
  const taken = minutesTaken(student);
  const long = (ms: number) => taken !== null && taken > 0 && ms / MINUTE / taken >= 0.25;
  return [
    row.total > 0 && row.solved === row.total && "Solved everything",
    row.solved === 0 && (row.tried > 0 ? "Tried, but solved none" : "Didn't start any question"),
    details.finish === "timeUp" && "Time ran out",
    long(now.idleMs) && "Idle 25% of the time or more",
    long(now.awayMs) && "Away 25% of the time or more",
  ].filter((note) => note !== false);
}

const percent = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`;
const people = (n: number) => (n === 1 ? "1 student" : `${n} students`);

/** The findings, in plain words. They name no students, so they can be shown to anyone. */
export function findings(students: Student[], title: (id: string) => string): string[] {
  const n = students.length;
  if (n === 0) return [];
  const list: string[] = [];
  const questions = questionStats(students);
  const [hardest] = questions;
  const easiest = questions[questions.length - 1];
  if (hardest && hardest.solved / hardest.students < easiest.solved / easiest.students) {
    list.push(
      `The hardest question was “${title(hardest.id)}”: ${percent(hardest.solved, hardest.students)} solved it. The easiest was “${title(easiest.id)}”, at ${percent(easiest.solved, easiest.students)}.`,
    );
  }
  const stuck = [...questions].sort((a, b) => b.started / b.students - a.started / a.students)[0];
  if (stuck?.started) list.push(`Students got stuck most on “${title(stuck.id)}”: ${stuck.started} of ${stuck.students} started it but didn't solve it.`);
  const skipped = [...questions].sort((a, b) => b.untouched / b.students - a.untouched / a.students)[0];
  if (skipped && skipped.untouched / skipped.students >= 0.25) {
    list.push(`“${title(skipped.id)}” was left untouched most: ${skipped.untouched} of ${skipped.students} didn't start it.`);
  }
  const none = students.filter((s) => s.row.solved === 0).length;
  if (none) list.push(`${people(none)} (${percent(none, n)}) solved no questions, and may need extra help.`);
  const late = students.filter((s) => s.details.finish === "timeUp").length;
  if (late) list.push(`Time ran out for ${people(late)} (${percent(late, n)}).`);
  const warned = students.filter((s) => s.row.warnings > 0).length;
  const [common] = warningBins(students);
  list.push(
    warned && common.count
      ? `${people(warned)} (${percent(warned, n)}) had at least one warning. The most common was “${common.label}”, for ${people(common.count)}.`
      : "Nobody had a warning.",
  );
  return list;
}
