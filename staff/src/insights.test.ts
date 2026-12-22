import { expect, it } from "vitest";
import { NO_WARNINGS } from "@/guard/warningTypes";
import { findings, median, notes, questionStats, ranked, solvedBins, timeBins } from "./insights";
import type { Student } from "./Progress";

const START = Date.parse("2026-12-22T04:00:00.000Z");
/** Finished after `minutes`, with a and b solved, started or neither. */
const student = (roll: string, status: Record<string, "solved" | "tried">, minutes: number, details = {}, idleMs = 0) =>
  ({
    row: {
      roll, total: 2, warnings: 0,
      solved: Object.values(status).filter((s) => s === "solved").length,
      tried: Object.values(status).filter((s) => s === "tried").length,
      startedAt: new Date(START).toISOString(), finishedAt: new Date(START + minutes * 60_000).toISOString(),
    },
    details: { order: ["a", "b"], status, scores: {}, warnings: NO_WARNINGS, finish: "submitted", ...details },
    now: { status: "finished", idleMs, awayMs: 0 },
  }) as unknown as Student;

const group = [student("A1", { a: "solved", b: "solved" }, 42), student("A2", { a: "solved", b: "tried" }, 58), student("A3", {}, 60, { finish: "timeUp" })];

it("counts every student once in each chart", () => {
  expect(solvedBins(group).map((b) => b.count)).toEqual([1, 1, 1]);
  expect(timeBins(group)).toEqual([
    { label: "40–45", count: 1 }, { label: "45–50", count: 0 }, { label: "50–55", count: 0 }, { label: "55–60", count: 1 }, { label: "60–65", count: 1 },
  ]);
});

it("lists the hardest question first", () => {
  expect(questionStats(group)).toEqual([
    { id: "b", solved: 1, started: 1, untouched: 1, students: 3 },
    { id: "a", solved: 2, started: 0, untouched: 1, students: 3 },
  ]);
});

it("goes by the marks once there are any, not by the last Check", () => {
  const marked = student("A4", { a: "solved" }, 30, { scores: { a: { passed: 3, total: 5 }, b: { passed: 0, total: 5 } } });
  expect(questionStats([marked]).find((q) => q.id === "a")).toMatchObject({ solved: 0, started: 1 });
});

it("puts the findings in words", () => {
  const text = findings(group, (id) => id.toUpperCase()).join("\n");
  expect(text).toContain("The hardest question was “B”: 33% solved it. The easiest was “A”, at 67%.");
  expect(text).toContain("1 student (33%) solved no questions");
  expect(text).toContain("Time ran out for 1 student (33%)");
  expect(text).toContain("Nobody had a warning.");
  expect(findings([], (id) => id)).toEqual([]);
});

it("ranks students and says what stands out", () => {
  expect(ranked([...group].reverse()).map((s) => s.row.roll)).toEqual(["A1", "A2", "A3"]);
  expect(notes(group[2])).toEqual(["Didn't start any question", "Time ran out"]);
  expect(notes(student("A5", { a: "tried" }, 40, {}, 10 * 60_000))).toEqual(["Tried, but solved none", "Idle 25% of the time or more"]);
});

it("finds the middle", () => {
  expect([median([]), median([3, 1, 2]), median([4, 1])]).toEqual([null, 2, 2.5]);
});
