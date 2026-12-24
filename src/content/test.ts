// The test students take: its title, its times and its questions. It comes from Appwrite each time,
// so an old app can't start one, not even without internet. A test that has started has its own copy: see
// startTest.

import { createStore, useSelector } from "@tanstack/react-store";
import { fetchRows } from "./appwrite";
import { isOlder, VERSION } from "@/version";
import type { Question, Test, TestCase } from "./types";

interface Loaded {
  /** null: not loaded, or this app is too old for it. */
  test: Test | null;
  loading: boolean;
  /** Why the latest one couldn't be loaded. */
  problem: string | null;
  /** The version this app must be updated to first. */
  needs: string | null;
}

class TooOld extends Error {
  constructor(readonly needs: string) {
    super(`This is version ${VERSION}, and the test needs ${needs}`);
  }
}

interface TestRow extends Omit<Test, "id" | "questions"> {
  $id: string;
  /** The oldest app that may take it. Tests without one are for older apps: see "Blocking old versions" in README.md. */
  minVersion: string | null;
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
  const row = (await fetchRows<TestRow>("tests")).find((r) => r.minVersion);
  if (!row?.minVersion) throw new Error("There is no public test with a minVersion");
  if (isOlder(VERSION, row.minVersion)) throw new TooOld(row.minVersion);
  const { $id: id, title, minutes, idleAfterMinutes } = row;
  if (!(minutes > 0 && idleAfterMinutes > 0)) throw new Error(`Test "${id}" needs a time limit and an idle limit`);
  const questions = (await fetchRows<QuestionRow>("questions", { testId: id })).map(toQuestion);
  if (questions.length === 0) throw new Error(`Test "${id}" has no public questions`);
  return { id, title, minutes, idleAfterMinutes, questions };
}

export const loadedTest = createStore<Loaded>({ test: null, loading: false, problem: null, needs: null });
export const useLoadedTest = () => useSelector(loadedTest, (state) => state);

export async function loadTest() {
  if (loadedTest.state.loading) return;
  loadedTest.setState(() => ({ test: null, loading: true, problem: null, needs: null }));
  try {
    const test = await fetchTest();
    loadedTest.setState(() => ({ test, loading: false, problem: null, needs: null }));
  } catch (e) {
    console.warn("Couldn't load the test.", e);
    loadedTest.setState(() => ({
      test: null,
      loading: false,
      problem: e instanceof Error ? e.message : String(e),
      needs: e instanceof TooOld ? e.needs : null,
    }));
  }
}
