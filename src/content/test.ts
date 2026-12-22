// The test students take: its title, its times and its questions. It comes from Appwrite, and the last
// one loaded is kept on this computer for when there is no internet. A test that has started has its own
// copy: see startTest.

import { createStore, useSelector } from "@tanstack/react-store";
import { fetchRows } from "./appwrite";
import type { Question, Test, TestCase } from "./types";

/** Not "quicktest.test": an early version kept a student's attempt there, and some computers still have it. */
const KEY = "quicktest.loadedTest";

interface Loaded {
  /** null: none on this computer yet. */
  test: Test | null;
  loading: boolean;
  /** Why the latest one couldn't be loaded. */
  problem: string | null;
}

interface TestRow extends Omit<Test, "id" | "questions"> {
  $id: string;
}

interface QuestionRow extends Omit<Question, "id" | "tests" | "hiddenTests"> {
  $id: string;
  /** JSON: a list of test cases. */
  tests: string;
  hiddenTests: string;
}

function parseCases(json: string, params: string[]): TestCase[] {
  const cases = JSON.parse(json) as TestCase[];
  const right = (c: TestCase) => Array.isArray(c?.args) && c.args.length === params.length && c.expected !== undefined;
  if (!Array.isArray(cases) || !cases.every(right)) throw new Error("a test needs one argument per parameter, and an answer");
  return cases;
}

/** Throws on a mistake in the row: leaving the question out would quietly make the test shorter. */
function toQuestion(row: QuestionRow): Question {
  const { $id: id, title, difficulty, description, starter, method, params, anyOrder, printed } = row;
  try {
    const tests = parseCases(row.tests, params);
    const hiddenTests = parseCases(row.hiddenTests, params);
    if (tests.length === 0) throw new Error("it has no tests");
    if (printed && [...tests, ...hiddenTests].some((c) => typeof c.expected !== "string")) {
      throw new Error("the answer to a printing question must be text");
    }
    return { id, title, difficulty, description, starter, method, params, anyOrder, printed, tests, hiddenTests };
  } catch (e) {
    throw new Error(`Question "${id}" has a mistake: ${e instanceof Error ? e.message : e}`);
  }
}

async function fetchTest(): Promise<Test> {
  const [row] = await fetchRows<TestRow>("tests");
  if (!row) throw new Error("There is no public test");
  const { $id: id, title, minutes, idleAfterMinutes } = row;
  if (!(minutes > 0 && idleAfterMinutes > 0)) throw new Error(`Test "${id}" needs a time limit and an idle limit`);
  const questions = (await fetchRows<QuestionRow>("questions", { testId: id })).map(toQuestion);
  if (questions.length === 0) throw new Error(`Test "${id}" has no public questions`);
  return { id, title, minutes, idleAfterMinutes, questions };
}

function savedTest(): Test | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Test> | null;
    const whole = saved?.title && saved.minutes && saved.idleAfterMinutes && Array.isArray(saved.questions) && saved.questions.length > 0;
    return whole ? (saved as Test) : null;
  } catch {
    return null;
  }
}

export const loadedTest = createStore<Loaded>({ test: savedTest(), loading: false, problem: null });
export const useLoadedTest = () => useSelector(loadedTest, (state) => state);

export async function loadTest() {
  if (loadedTest.state.loading) return;
  loadedTest.setState((s) => ({ ...s, loading: true, problem: null }));
  try {
    const test = await fetchTest();
    localStorage.setItem(KEY, JSON.stringify(test));
    loadedTest.setState(() => ({ test, loading: false, problem: null }));
  } catch (e) {
    console.warn("Couldn't load the test.", e);
    loadedTest.setState((s) => ({ ...s, loading: false, problem: e instanceof Error ? e.message : String(e) }));
  }
}
