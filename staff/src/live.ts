// What a report means now. Reports come every 30 seconds or so, and times keep counting in between.

import type { ReportDetails } from "@/test/report";
import type { ProgressRow } from "./backend";

/** Three reports missed. */
const OFFLINE_MS = 95_000;

export type Status = "offline" | "away" | "idle" | "active" | "marking" | "finished";
export const STATUS_LABELS: Record<Status, string> = {
  offline: "No signal",
  away: "Left the window",
  idle: "Idle",
  active: "Active",
  marking: "Marking",
  finished: "Finished",
};

export interface Live {
  status: Status;
  /** How long they have been offline, away or idle. */
  statusMs: number;
  idleMs: number;
  awayMs: number;
  leftMs: number;
}

/** `heardAt`: when this row arrived, by this computer's clock. */
export function live(row: ProgressRow, details: ReportDetails, heardAt: number, now: number): Live {
  const age = Math.max(0, now - heardAt);
  const { phase, idleMs, awayMs, quietMs } = row;
  if (phase === "done") return { status: "finished", statusMs: 0, idleMs, awayMs, leftMs: 0 };
  const offline = age > OFFLINE_MS;
  if (phase === "grading") return { status: offline ? "offline" : "marking", statusMs: offline ? age : 0, idleMs, awayMs, leftMs: 0 };
  // Without a signal, nobody knows what they are doing: the last known times stand.
  const more = offline ? 0 : age;
  const leftMs = Math.max(0, row.leftMs - age);
  const quiet = row.away ? 0 : quietMs + more;
  const idle = quiet >= details.idleAfterMinutes * 60_000;
  const times = { idleMs: idleMs + (idle ? quiet : 0), awayMs: awayMs + (row.away ? more : 0), leftMs };
  if (offline) return { status: "offline", statusMs: age, ...times };
  if (row.away) return { status: "away", statusMs: 0, ...times };
  return idle ? { status: "idle", statusMs: quiet, ...times } : { status: "active", statusMs: 0, ...times };
}
