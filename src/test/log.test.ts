import { expect, it } from "vitest";
import { noteWriting, type HistoryEvent } from "./history";
import { describe, logPages, questionStats } from "./log";

const SEC = 1000;
const name = (id: string) => `question ${id}`;

it("joins writing into one entry, until a pause or something else", () => {
  let history: HistoryEvent[] = [];
  history = noteWriting(history, "1", 0, 0);
  history = noteWriting(history, "1", 2, 20 * SEC);
  history = noteWriting(history, "1", 1, 45 * SEC);
  expect(history).toEqual([{ at: 0, type: "wrote", questionId: "1", ms: 45 * SEC, lines: 3 }]);
  history = noteWriting(history, "1", -1, 100 * SEC); // after a pause
  history = noteWriting(history, "2", 0, 101 * SEC);
  expect(history.map((e) => describe(e, name))).toEqual([
    "Wrote for 45 sec in question 1, 3 lines added",
    "Edited question 1, 1 line removed",
    "Edited question 2",
  ]);
});

it("says why a run failed", () => {
  expect(describe({ at: 0, type: "ran", questionId: "1", result: "error", error: "NameError: x (line 4)" }, name)).toBe("Ran question 1: NameError: x (line 4)");
  expect(describe({ at: 0, type: "checked", questionId: "1", result: "1 of 3 tests passed" }, name)).toBe("Checked question 1: 1 of 3 tests passed");
});

const visit: HistoryEvent[] = [
  { at: 0, type: "opened", questionId: "a" },
  { at: 10 * SEC, type: "ran", questionId: "a", result: "error", error: "x" },
  { at: 20 * SEC, type: "ran", questionId: "a", result: "1 of 2 tests passed" },
  { at: 30 * SEC, type: "opened", questionId: "b" },
  { at: 40 * SEC, type: "tab" },
  { at: 60 * SEC, type: "returned", ms: 20 * SEC },
  { at: 70 * SEC, type: "opened", questionId: "a" },
  { at: 75 * SEC, type: "checked", questionId: "a", result: "10 of 10 tests passed" },
];

it("adds up time, runs and failures for each question", () => {
  expect(questionStats(visit, 100 * SEC)).toEqual([
    { id: "a", ms: 60 * SEC, runs: 3, failed: 2 },
    { id: "b", ms: 20 * SEC, runs: 0, failed: 0 },
  ]);
  // Away now, and then finished: neither counts further.
  expect(questionStats([...visit, { at: 80 * SEC, type: "window" }], 500 * SEC)[0].ms).toBe(40 * SEC);
  expect(questionStats([...visit, { at: 90 * SEC, type: "submitted" }], 500 * SEC)[0].ms).toBe(50 * SEC);
});

it("splits a long log into pages", () => {
  const pages = logPages(Array.from({ length: 120 }, (_, at) => ({ at, type: "copy" as const })));
  expect(pages.map((p) => p.length)).toEqual([50, 50, 20]);
});
