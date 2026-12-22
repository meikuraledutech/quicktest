// The report staff download: one line per student, for Excel or Google Sheets.

import { WARNING_LABELS, WARNING_TYPES } from "@/guard/warningTypes";
import { STATUS_LABELS } from "./live";
import type { Student } from "./Progress";

type Cell = string | number;

/** Text that starts like a formula would run as one, and anyone can send a report. */
const safe = (text: string) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
const toLine = (cells: Cell[]) => cells.map((c) => (typeof c === "number" ? String(c) : quote(safe(c)))).join(",");
/** Excel would turn a roll number such as 22E045 into a number, and 12-05 into a date. */
const rollCell = (roll: string) => (/^\d[\dE/-]*$/.test(roll) ? quote(`="${roll}"`) : quote(safe(roll)));

const minutes = (ms: number) => Math.round(ms / 6000) / 10;
const two = (n: number) => String(n).padStart(2, "0");
const day = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const dayTime = (at: string) => {
  const d = new Date(at);
  return `${day(d)} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

function result({ details }: Student, id: string): string {
  if (!details.order.includes(id)) return ""; // from another test
  const score = details.scores[id];
  if (score) return `${score.passed} of ${score.total} tests`;
  const status = details.status[id];
  return status ? { solved: "Solved", tried: "Started" }[status] : "Not started";
}

export function toCsv(students: Student[], titles: Record<string, string>): string {
  const title = (id: string) => titles[id] ?? id;
  // Each student has the questions in a different order.
  const ids = [...new Set(students.flatMap((s) => s.details.order))].sort((a, b) => title(a).localeCompare(title(b), undefined, { numeric: true }));
  const header = toLine([
    "Roll number", "Name", "Status", "Solved", "Questions", "Started but not solved", "Started", "Finished", "How it ended",
    "Minutes taken", "Idle minutes", "Away minutes", "Warnings", ...WARNING_TYPES.map((type) => WARNING_LABELS[type]), ...ids.map(title),
  ]);
  const lines = students.map((student) => {
    const { row, details, now } = student;
    const { finishedAt } = row;
    const rest = toLine([
      row.name ?? "",
      STATUS_LABELS[now.status],
      row.solved,
      row.total,
      row.tried,
      dayTime(row.startedAt),
      finishedAt ? dayTime(finishedAt) : "",
      finishedAt ? (details.finish === "timeUp" ? "Time ran out" : "Submitted") : "",
      finishedAt ? minutes(Date.parse(finishedAt) - Date.parse(row.startedAt)) : "",
      minutes(now.idleMs),
      minutes(now.awayMs),
      row.warnings,
      ...WARNING_TYPES.map((type) => details.warnings[type] ?? 0),
      ...ids.map((id) => result(student, id)),
    ]);
    return `${rollCell(row.roll)},${rest}`;
  });
  return `${[header, ...lines].join("\r\n")}\r\n`;
}

export function downloadReport(students: Student[], titles: Record<string, string>) {
  // The mark at the start tells Excel it's UTF-8, so names in other scripts show correctly.
  const url = URL.createObjectURL(new Blob(["\uFEFF", toCsv(students, titles)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  const now = new Date();
  link.href = url;
  link.download = `quick-test-report-${day(now)}-${two(now.getHours())}${two(now.getMinutes())}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // some browsers read it only after the click
}
