import { expect, it } from "vitest";
import { NO_WARNINGS } from "@/guard/warningTypes";
import { toCsv } from "./csv";
import type { Student } from "./Progress";

const student = (row: object = {}, details: object = {}, status = "finished") =>
  ({
    row: {
      roll: "22CS045", name: "Asha", solved: 1, total: 2, tried: 1, warnings: 2,
      startedAt: "2026-12-22T04:00:00.000Z", finishedAt: "2026-12-22T05:30:00.000Z", ...row,
    },
    details: {
      order: ["b", "a"], status: { a: "solved", b: "tried" }, finish: "submitted", warnings: { ...NO_WARNINGS, paste: 2 },
      scores: { a: { passed: 5, total: 5 }, b: { passed: 1, total: 4 } }, ...details,
    },
    now: { status, idleMs: 90_000, awayMs: 0 },
  }) as unknown as Student;
const lines = (students: Student[], titles = {}) => toCsv(students, titles).trimEnd().split("\r\n");

it("has a line per student, with the questions in the same order for everyone", () => {
  const [header, first, second] = lines([student(), student({ roll: "22CS046" }, { order: ["a", "b"] })], { a: "Add", b: "Sort, then print" });
  expect(header).toMatch(/,Add,"Sort, then print"$/);
  expect(first).toMatch(/^22CS045,Asha,Finished,1,2,1,/);
  expect(first).toMatch(/,Submitted,90,1.5,0,2,0,0,0,0,2,5 of 5 tests,1 of 4 tests$/);
  expect(second).toMatch(/,5 of 5 tests,1 of 4 tests$/);
});

it("shows where an unfinished student is", () => {
  const line = lines([student({ finishedAt: null, name: null }, { scores: {}, finish: null, status: { a: "solved" } }, "active")])[1];
  expect(line).toMatch(/^22CS045,,Active,/);
  expect(line).toMatch(/,,,,1.5,0,2,0,0,0,0,2,Solved,Not started$/);
});

it("leaves questions from another test empty", () => {
  expect(lines([student(), student({}, { order: ["c"], scores: {}, status: {} })])[2]).toMatch(/,2,,,Not started$/);
});

it("keeps roll numbers as text, and never writes a formula from a report", () => {
  expect(lines([student({ roll: "22E045" })])[1]).toMatch(/^"=""22E045""",/);
  expect(lines([student({}, { order: ["=1+1"] })])[0]).toMatch(/,'=1\+1$/);
});
