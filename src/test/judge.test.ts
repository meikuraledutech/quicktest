/// <reference types="node" />
// Runs the real harness in Pyodide, so these also check the sample questions are solvable.
import { readFileSync } from "node:fs";
import { loadPyodide } from "pyodide";
import { beforeAll, describe, expect, it } from "vitest";
import { SAMPLE_QUESTIONS as QUESTIONS } from "@/content/sampleQuestions";
import type { CaseReply } from "@/python/protocol";
import { firstError, judge, sameValue } from "./judge";

const SOLUTIONS: Record<string, string> = {
  "contains-duplicate": `class Solution:
    def contains_duplicate(self, nums): return len(set(nums)) < len(nums)`,
  "valid-palindrome": `class Solution:
    def is_palindrome(self, s):
        t = [c.lower() for c in s if c.isalnum()]
        return t == t[::-1]`,
  "two-sum": `class Solution:
    def two_sum(self, nums, target):
        seen = {}
        for i, n in enumerate(nums):
            if target - n in seen: return (i, seen[target - n])
            seen[n] = i`,
  "valid-parentheses": `class Solution:
    def is_valid(self, s):
        stack = []
        for c in s:
            if c in "([{": stack.append(c)
            elif not stack or stack.pop() + c not in ("()", "[]", "{}"): return False
        return not stack`,
  "merge-intervals": `class Solution:
    def merge(self, intervals):
        out = []
        for a, b in sorted(intervals):
            if out and a <= out[-1][1]: out[-1][1] = max(out[-1][1], b)
            else: out.append([a, b])
        return out`,
};

let run: (code: string, method: string, args: string) => string;
beforeAll(async () => {
  const py = await loadPyodide();
  const space = py.toPy({ __name__: "harness" });
  py.runPython(readFileSync("src/python/harness.py", "utf8"), { globals: space });
  run = space.get("run_case");
}, 60_000);

const reply = (code: string, method = "f", args = "[]") => JSON.parse(run(code, method, args)) as CaseReply;
const runCase = async (r: { code: string; method: string; args: string }) => ({
  kind: "done" as const,
  reply: reply(r.code, r.method, r.args),
});

describe("questions", () => {
  it.each(QUESTIONS.map((q) => [q.id, q] as const))("%s: solvable, starter fails", async (id, q) => {
    const all = [...q.tests, ...q.hiddenTests];
    const solved = await judge(q, SOLUTIONS[id], all, runCase);
    expect(solved.map((o) => o.status)).toEqual(all.map(() => "pass"));
    const starter = await judge(q, q.starter, all, runCase);
    expect(starter.map((o) => o.status)).toEqual(all.map(() => "wrong"));
    expect(q.tests.every((t) => t.args.length === q.params.length)).toBe(true);
  });
});

describe("harness", () => {
  const body = (line: string) => `class Solution:\n    def f(self):\n        ${line}`;

  it("captures print and reports the student's line", () => {
    expect(reply(body("print('hi'); return 1"))).toEqual({ value: "1", stdout: "hi\n" });
    expect(reply(body("return 1 / 0")).error).toBe("ZeroDivisionError: division by zero (line 3)");
    expect(reply("class Solution:\n  def f(self)\n    pass").error).toMatch(/^SyntaxError: .*\(line 2\)$/);
  });
  it("explains a missing class or method, input() and odd return values", () => {
    expect(reply("x = 1").error).toContain("class named Solution");
    expect(reply("class Solution: pass").error).toContain("method named f");
    expect(reply(body("return input()")).error).toContain("input() isn't available");
    expect(reply(body("return {1}")).error).toBe("Can't check a returned set: {1}");
    expect(reply(body("exit()")).error).toBeTruthy();
  });
  it("cuts long output", () => {
    expect(reply(body("print('x' * 10**6)")).stdout.length).toBeLessThan(20_100);
  });
});

it("reports broken code once, but a crash on one input per test", async () => {
  const q = QUESTIONS[0];
  const broken = await judge(q, "class Solution:\n  def contains_duplicate(self, nums)\n    pass", q.tests, runCase);
  expect(broken.map((o) => [o.status, o.codeError])).toEqual([["error", true], ["skipped", undefined]]);
  expect(broken[0].error).toMatch(/^SyntaxError/);
  const crash = await judge(q, "class Solution:\n  def contains_duplicate(self, nums): return 1 / 0", q.tests, runCase);
  expect(firstError(crash)).toBe("ZeroDivisionError: division by zero (line 2)");
  expect(firstError(await judge(q, SOLUTIONS[q.id], q.tests, runCase))).toBeUndefined();
  expect(crash.map((o) => [o.status, o.codeError])).toEqual([["error", undefined], ["error", undefined]]);
});

it("skips the rest after a timeout", async () => {
  const q = QUESTIONS[0];
  const outcomes = await judge(q, "", q.hiddenTests, async () => ({ kind: "timeout" }));
  expect(firstError(outcomes)).toContain("Stopped after 5 seconds");
  expect(outcomes.map((o) => o.status)).toEqual(["timeout", "skipped", "skipped", "skipped"]);
});

it("compares values", () => {
  expect(sameValue([1, 0], [0, 1])).toBe(false);
  expect(sameValue([1, 0], [0, 1], true)).toBe(true);
  expect(sameValue([1, 1], [0, 1], true)).toBe(false);
  expect(sameValue(1, true)).toBe(false);
  expect(sameValue({ a: [1] }, { a: [1] })).toBe(true);
});

it("fails code that crashes Python, without trying its other tests", async () => {
  const crashed = await judge(QUESTIONS[0], "", QUESTIONS[0].tests, async () => ({ kind: "crashed", message: "stack" }));
  expect(crashed.map((o) => o.status)).toEqual(["error", "skipped"]);
  expect(firstError(crashed)).toContain("made Python stop working: stack");
});

it("checks a printing question by what it prints", async () => {
  const q = { ...QUESTIONS[0], method: "f", params: [], printed: true };
  const status = async (line: string) =>
    (await judge(q, `class Solution:\n  def f(self):\n    ${line}`, [{ args: [], expected: "  *\n***" }], runCase))[0].status;
  expect(await status("print('  *'); print('***')")).toBe("pass");
  expect(await status("print('  *  '); print('***', end=' '); print()")).toBe("pass"); // can't be seen
  expect(await status("print('*'); print('***')")).toBe("wrong");
  expect(await status("print('  *'); print(); print('***')")).toBe("wrong");
  expect(await status("return '  *\\n***'")).toBe("wrong");
});
