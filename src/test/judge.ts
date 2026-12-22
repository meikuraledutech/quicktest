import type { Json, Question, TestCase } from "@/content/types";
import type { CaseRun } from "@/python/runner";

export interface CaseOutcome {
  status: "pass" | "wrong" | "error" | "timeout" | "skipped";
  /** What the method returned, as JSON. For a printing question, what it printed. */
  got?: string;
  error?: string;
  /** The code itself is broken (a syntax error, say), not its answer to this test. */
  codeError?: boolean;
  stdout: string;
}

type RunCase = (request: { code: string; method: string; args: string }) => Promise<CaseRun>;

export function sameValue(a: Json, b: Json, anyOrder = false): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    if (anyOrder) {
      const left = [...b];
      return a.every((x) => {
        const at = left.findIndex((y) => sameValue(x, y));
        if (at >= 0) left.splice(at, 1);
        return at >= 0;
      });
    }
    return a.every((x, i) => sameValue(x, b[i]));
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => k in b && sameValue(a[k], b[k]));
  }
  return a === b;
}

/** Spaces at the end of a line and empty lines at the end can't be seen, so they don't count. */
const tidy = (text: string) => text.replace(/[^\S\n]+$/gm, "").trimEnd();

/** Runs the cases in order. Skips the rest once the code itself turns out broken, or a case
 *  times out or crashes Python: the others would most likely do the same, at several seconds each. */
export async function judge(question: Question, code: string, cases: TestCase[], runCase: RunCase): Promise<CaseOutcome[]> {
  const outcomes: CaseOutcome[] = [];
  let stuck = false;
  for (const test of cases) {
    if (stuck) {
      outcomes.push({ status: "skipped", stdout: "" });
      continue;
    }
    const run = await runCase({ code, method: question.method, args: JSON.stringify(test.args) });
    if (run.kind === "timeout") {
      stuck = true;
      outcomes.push({ status: "timeout", stdout: "" });
      continue;
    }
    if (run.kind === "crashed") {
      stuck = true;
      outcomes.push({ status: "error", error: `Your code made Python stop working: ${run.message}`, stdout: "" });
      continue;
    }
    const { value, error, codeError, stdout } = run.reply;
    if (value === undefined) {
      outcomes.push({ status: "error", error, codeError, stdout });
      if (codeError) stuck = true;
    } else {
      const pass = question.printed
        ? tidy(stdout) === tidy(String(test.expected))
        : sameValue(JSON.parse(value) as Json, test.expected, question.anyOrder);
      outcomes.push({ status: pass ? "pass" : "wrong", got: question.printed ? JSON.stringify(stdout) : value, stdout });
    }
  }
  return outcomes;
}

/** The first error in these outcomes, if the code crashed or got stuck on any of them. */
export function firstError(outcomes: CaseOutcome[]): string | undefined {
  const failed = outcomes.find((o) => o.status === "error" || o.status === "timeout");
  if (!failed) return undefined;
  return failed.error ?? "Stopped after 5 seconds. Look for a loop that never ends.";
}

export const countPassed = (outcomes: CaseOutcome[]) => outcomes.filter((o) => o.status === "pass").length;
