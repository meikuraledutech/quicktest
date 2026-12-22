// The activity log, for the result screen and the staff page: the history in words, and time per question.

import { WARNING_LABELS } from "@/guard/warningTypes";
import { duration, inOrder, type HistoryEvent } from "./history";

/** The log is sent and saved in pages of this many entries, so only the pages that changed are sent again. */
const PAGE_SIZE = 50;

export function logPages(history: HistoryEvent[]): HistoryEvent[][] {
  const pages = [];
  for (let i = 0; i < history.length; i += PAGE_SIZE) pages.push(history.slice(i, i + PAGE_SIZE));
  return pages;
}

/** Whether a run or check passed every test. Undefined for other entries. */
export function passed({ type, result }: HistoryEvent): boolean | undefined {
  if (type !== "ran" && type !== "checked") return undefined;
  const [, right, total] = /^(\d+) of (\d+) /.exec(result ?? "") ?? [];
  return right !== undefined && right === total;
}

const linesChanged = (lines = 0) =>
  lines === 0 ? "" : `, ${Math.abs(lines)} ${Math.abs(lines) === 1 ? "line" : "lines"} ${lines > 0 ? "added" : "removed"}`;

/** `name`: what to call a question, such as "question 3". */
export function describe({ type, ms = 0, questionId = "", result, error, lines }: HistoryEvent, name: (questionId: string) => string): string {
  const question = name(questionId);
  switch (type) {
    case "signedIn":
      return "Signed in";
    case "started":
      return "Started the test";
    case "opened":
      return `Opened ${question}`;
    case "wrote":
      return `${ms < 1000 ? "Edited" : `Wrote for ${duration(ms)} in`} ${question}${linesChanged(lines)}`;
    case "ran":
      return `Ran ${question}: ${error ?? result}`;
    case "checked":
      return `Checked ${question}: ${error ?? result}`;
    case "reset":
      return `Reset the code of ${question}`;
    case "returned":
      return `Came back after ${duration(ms)}`;
    case "idle":
      return `Idle for ${duration(ms)}`;
    case "submitted":
      return "Submitted the test";
    case "timeUp":
      return "Time ran out, test submitted";
    case "signedOut":
      return "Signed out";
    default:
      return WARNING_LABELS[type];
  }
}

export interface QuestionStats {
  id: string;
  /** With the question open, without idle time and time outside the window. */
  ms: number;
  /** Runs and checks. */
  runs: number;
  failed: number;
}

/** For each question opened, in the order they first were. `now`: until when to count, by the student's clock. */
export function questionStats(history: HistoryEvent[], now: number): QuestionStats[] {
  const stats = new Map<string, QuestionStats>();
  let open: QuestionStats | undefined;
  let since = 0;
  let leftAt: number | undefined;
  const stop = (at: number) => {
    if (open) open.ms += Math.max(0, at - since);
    open = undefined;
  };
  for (const event of inOrder(history)) {
    const { type, at, ms = 0, questionId = "" } = event;
    if (type === "opened") {
      stop(at);
      open = stats.get(questionId) ?? { id: questionId, ms: 0, runs: 0, failed: 0 };
      stats.set(questionId, open);
      since = at;
    } else if (type === "idle" || type === "returned") {
      if (open) open.ms -= ms;
      if (type === "returned") leftAt = undefined;
    } else if (type === "tab" || type === "window" || type === "closed") {
      leftAt = at;
    } else if (type === "submitted" || type === "timeUp") {
      stop(at);
    }
    const right = passed(event);
    const ran = right === undefined ? undefined : stats.get(questionId);
    if (ran) {
      ran.runs++;
      if (!right) ran.failed++;
    }
  }
  stop(Math.min(now, leftAt ?? now));
  return [...stats.values()].map((s) => ({ ...s, ms: Math.max(0, s.ms) }));
}
