import { expect, it } from "vitest";
import type { ReportDetails } from "@/test/report";
import type { ProgressRow } from "./backend";
import { live } from "./live";

const MIN = 60_000;
const details = { idleAfterMinutes: 2 } as ReportDetails;
const row = (change: Partial<ProgressRow> = {}) =>
  ({ phase: "running", leftMs: 100 * MIN, idleMs: 5 * MIN, awayMs: MIN, quietMs: 0, away: null, ...change }) as ProgressRow;

it("keeps counting between reports", () => {
  expect(live(row(), details, 0, 20_000)).toEqual({ status: "active", statusMs: 0, idleMs: 5 * MIN, awayMs: MIN, leftMs: 100 * MIN - 20_000 });
  expect(live(row({ quietMs: 110_000 }), details, 0, 20_000)).toMatchObject({ status: "idle", statusMs: 130_000, idleMs: 5 * MIN + 130_000 });
  expect(live(row({ away: "tab" }), details, 0, 20_000)).toMatchObject({ status: "away", awayMs: MIN + 20_000, idleMs: 5 * MIN });
});

it("shows a student with no signal, and stops guessing their times", () => {
  expect(live(row({ away: "tab" }), details, 0, 10 * MIN)).toMatchObject({ status: "offline", statusMs: 10 * MIN, awayMs: MIN, idleMs: 5 * MIN, leftMs: 90 * MIN });
  expect(live(row({ phase: "grading" }), details, 0, 10 * MIN).status).toBe("offline");
});

it("leaves a finished student as they were", () => {
  expect(live(row({ phase: "done" }), details, 0, 600 * MIN)).toMatchObject({ status: "finished", idleMs: 5 * MIN, awayMs: MIN });
});
