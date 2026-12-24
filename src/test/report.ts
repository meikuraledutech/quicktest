// Sends this student's progress to the "track" function (appwrite/track), for the staff page. Each report
// is the whole picture, so one that gets lost doesn't matter: the next one replaces it.

import { totalWarnings, type WarningCounts } from "@/guard/warningTypes";
import { student } from "@/student/student";
import { VERSION } from "@/version";
import { summarize } from "./history";
import { logPages } from "./log";
import { network, setOnline } from "./network";
import { test, type Score, type TestState } from "./store";

/** The address must also be in `connect-src` in src-tauri/tauri.conf.json. */
const URL = "https://quicktest-track.sgp.appwrite.run/";
const TIMEOUT_MS = 10_000;
const LOOK_EVERY_MS = 1000;
/** Once the test is over: the result goes out within seconds. */
const FINISHED_GAP_MS = 5000;
/** Pages of the log in one report. Only a long log that is sent again has more. */
const MAX_PAGES = 4;
/** During the test, changed or not, so staff can tell a quiet student from one who is offline. Also the wait
 *  after a refusal. Every report is a database write, and Appwrite limits those per month. */
export const BEAT_MS = 30_000;
/** The code and the log are a write each, so during the test they go less often. */
const DETAILS_EVERY_MS = 120_000;
/** Without internet: often, so the student soon sees that it is back. */
const OFFLINE_RETRY_MS = 10_000;

/** The part of a report that is saved as JSON. */
export interface ReportDetails {
  idleAfterMinutes: number;
  warnings: WarningCounts;
  /** Question ids, in this student's order. */
  order: string[];
  status: TestState["status"];
  /** Empty until the test is marked. */
  scores: Record<string, Score>;
  /** When each question last became solved, in milliseconds since 1970 by the student's clock. Older apps don't send it. */
  solvedAt?: Record<string, number>;
  /** How the test ended. Older apps don't send it. */
  finish?: "submitted" | "timeUp" | null;
  /** By the student's clock, in milliseconds since 1970. Older apps don't send it. */
  endsAt?: number;
}

/** Most times are lengths: the student's clock may be wrong. The clock times are right compared with each other. */
export interface Report {
  id: string;
  roll: string;
  name: string;
  testId: string;
  phase: Exclude<TestState["phase"], "start">;
  startedAt: string;
  finishedAt: string | null;
  leftMs: number;
  currentId: string;
  /** Passed Check. Once marked: passed every test. */
  solved: number;
  /** Has code of their own, but not solved. */
  tried: number;
  total: number;
  /** Idle time that has ended. */
  idleMs: number;
  awayMs: number;
  /** Since the last sign of activity. */
  quietMs: number;
  away: string | null;
  warnings: number;
  details: string;
}

export function makeReport(state: TestState, { roll, name }: { roll: string; name: string }, now: number): Report | null {
  const { phase, attemptId, questions, status, scores, away, endsAt } = state;
  if (phase === "start" || !attemptId) return null;
  const time = summarize(state.history);
  const clock = Math.min(now, endsAt);
  const since = (at: number) => Math.max(0, Math.round(clock - at));
  const running = phase === "running";
  const solved = questions.filter(({ id }) =>
    phase === "done" ? scores[id]?.passed === scores[id]?.total : status[id] === "solved",
  );
  const details: ReportDetails = {
    idleAfterMinutes: state.idleAfterMinutes,
    warnings: state.warnings,
    order: questions.map((q) => q.id),
    status,
    scores,
    solvedAt: state.solvedAt,
    finish: state.history.some((e) => e.type === "timeUp") ? "timeUp" : time.finishedAt === undefined ? null : "submitted",
    endsAt,
  };
  return {
    id: attemptId,
    roll,
    name,
    testId: state.testId,
    phase,
    startedAt: new Date(time.startedAt ?? now).toISOString(),
    finishedAt: time.finishedAt === undefined ? null : new Date(time.finishedAt).toISOString(),
    leftMs: running ? Math.round(endsAt - clock) : 0,
    currentId: state.currentId,
    solved: solved.length,
    tried: questions.filter((q) => status[q.id] && !solved.includes(q)).length,
    total: questions.length,
    idleMs: Math.round(time.idleMs),
    awayMs: Math.round(time.awayMs) + (running && away ? since(away.since) : 0),
    quietMs: running && !away ? since(state.lastActive) : 0,
    away: running && away ? away.type : null,
    warnings: totalWarnings(state.warnings),
    details: JSON.stringify(details),
  };
}

/** Starts sending. Returns a function that stops it. */
export function startReporting(): () => void {
  let sent = { key: "", code: "" };
  /** The log's pages as JSON, as staff have them. */
  let sentLog = { attemptId: "", pages: [] as string[] };
  let triedAt = -Infinity;
  /** When the code and the log were last sent. */
  let detailsAt = -Infinity;
  let failed = false;
  let sending = false;
  /** Kept after signing out, so the result still gets sent. */
  let owner = { attemptId: "", roll: "", name: "" };

  async function look() {
    if (sending) return;
    const state = test.state;
    const now = Date.now();
    const { roll, name } = student.state;
    if (roll) owner = { attemptId: state.attemptId, roll, name };
    if (owner.attemptId !== state.attemptId) return;
    const wait = now - triedAt;
    const { attemptId, phase, currentId, status, scores, warnings, away, history } = state;
    const running = phase === "running";
    const gap = failed && !network.state ? OFFLINE_RETRY_MS : failed || running ? BEAT_MS : FINISHED_GAP_MS;
    const firstReport = sentLog.attemptId !== attemptId; // staff have nothing of this attempt yet
    if (wait < gap && !(firstReport && !failed)) return;

    const key = JSON.stringify([attemptId, owner.name, phase, currentId, status, scores, warnings, away, history.length]);
    const code = attemptId + JSON.stringify(state.code);
    const detailsDue = !running || firstReport || now - detailsAt >= DETAILS_EVERY_MS;
    const codeDue = detailsDue && code !== sent.code;
    const beatDue = running && roll !== null && wait >= BEAT_MS;
    const known = firstReport ? [] : sentLog.pages;
    const log = (detailsDue ? logPages(history) : [])
      .map((entries, page) => ({ page, entries, json: JSON.stringify(entries) }))
      .filter(({ page, json }) => json !== known[page])
      .slice(0, MAX_PAGES);
    if (key === sent.key && !codeDue && !beatDue && log.length === 0) return;
    const report = makeReport(state, owner, now);
    if (!report) return;

    sending = true;
    triedAt = now;
    try {
      const reply = await fetch(URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...report,
          version: VERSION,
          log: log.map(({ page, entries }) => ({ page, entries })),
          ...(codeDue && { code: JSON.stringify(state.code) }),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch((e) => {
        setOnline(false);
        throw e;
      });
      setOnline(true); // even if it refuses the report
      if (!reply.ok) throw new Error(`${reply.status} ${await reply.text()}`);
      failed = false;
      sent = { key, code: codeDue ? code : sent.code };
      const pages = [...known];
      for (const { page, json } of log) pages[page] = json;
      sentLog = { attemptId, pages };
      if (codeDue || log.length > 0) detailsAt = now;
    } catch (e) {
      failed = true;
      console.warn("Couldn't send the progress. Trying again soon.", e);
    } finally {
      sending = false;
    }
  }

  // Back online: send what is waiting at once.
  const { unsubscribe } = network.subscribe((online) => {
    if (online && failed) triedAt = -Infinity;
  });
  void look();
  const timer = setInterval(() => void look(), LOOK_EVERY_MS);
  return () => {
    unsubscribe();
    clearInterval(timer);
  };
}
