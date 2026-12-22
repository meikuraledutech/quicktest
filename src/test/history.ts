import type { LeaveType, WarningType } from "@/guard/warningTypes";

export interface HistoryEvent {
  /** Clock time. For "idle" and "wrote", when it began. */
  at: number;
  type:
    | "signedIn"
    | "started"
    | "opened"
    | "wrote"
    | "ran"
    | "checked"
    | "reset"
    | WarningType
    | "returned"
    | "idle"
    | "submitted"
    | "timeUp"
    | "signedOut";
  /** How long they were away ("returned"), idle ("idle") or writing ("wrote"). */
  ms?: number;
  questionId?: string;
  /** What a run or check found. */
  result?: string;
  /** Why the code crashed, cut short. */
  error?: string;
  /** For "wrote": lines added, or removed if below zero. */
  lines?: number;
}

export interface TimeSummary {
  signedInAt?: number;
  startedAt?: number;
  finishedAt?: number;
  /** Start to finish. The next three add up to it. */
  totalMs: number;
  activeMs: number;
  /** In the test window, but doing nothing. */
  idleMs: number;
  /** Outside the test window. */
  awayMs: number;
}

const sum = (history: HistoryEvent[], type: HistoryEvent["type"]) =>
  history.reduce((ms, e) => ms + (e.type === type ? (e.ms ?? 0) : 0), 0);

export function summarize(history: HistoryEvent[]): TimeSummary {
  const startedAt = history.find((e) => e.type === "started")?.at;
  const finishedAt = history.find((e) => e.type === "submitted" || e.type === "timeUp")?.at;
  const totalMs = startedAt !== undefined && finishedAt !== undefined ? finishedAt - startedAt : 0;
  const idleMs = sum(history, "idle");
  const awayMs = sum(history, "returned");
  return {
    signedInAt: history.find((e) => e.type === "signedIn")?.at,
    startedAt,
    finishedAt,
    totalMs,
    activeMs: Math.max(0, totalMs - idleMs - awayMs),
    idleMs,
    awayMs,
  };
}

/** A longer pause in writing starts a new entry. */
const WRITING_PAUSE_MS = 30_000;

/** Notes a change to the code. One entry covers a whole spell of writing, until they do something else. */
export function noteWriting(history: HistoryEvent[], questionId: string, lines: number, now: number): HistoryEvent[] {
  const last = history[history.length - 1];
  if (last?.type === "wrote" && last.questionId === questionId && now - last.at - (last.ms ?? 0) < WRITING_PAUSE_MS) {
    return [...history.slice(0, -1), { ...last, ms: Math.max(0, now - last.at), lines: (last.lines ?? 0) + lines }];
  }
  return [...history, { at: now, type: "wrote", questionId, ms: 0, lines }];
}

/** In time order: an idle spell is written down when it ends, but listed when it began. */
export const inOrder = (history: HistoryEvent[]) => [...history].sort((a, b) => a.at - b.at);

/** Changes how the student left, on the entry already made for it. */
export function retypeLeave(history: HistoryEvent[], since: number, type: LeaveType): HistoryEvent[] {
  return history.map((e) => (e.at === since && (e.type === "tab" || e.type === "window") ? { ...e, type } : e));
}

export function duration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  if (h) return `${h} hr ${m} min`;
  return m ? `${m} min ${s} sec` : `${s} sec`;
}
