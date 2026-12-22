import { beforeEach, expect, it, vi } from "vitest";
import { SAMPLE_QUESTIONS } from "./sampleQuestions";

const saved = new Map<string, string>();
const TEST_ROW = { $id: "t1", title: "My test", minutes: 180, idleAfterMinutes: 2, position: 1 };
const LOADED = { id: "t1", title: "My test", minutes: 180, idleAfterMinutes: 2, questions: SAMPLE_QUESTIONS };
const row = ({ id, tests, hiddenTests, ...rest }: (typeof SAMPLE_QUESTIONS)[number]) => ({
  $id: id, ...rest, tests: JSON.stringify(tests), hiddenTests: JSON.stringify(hiddenTests),
});
const asked: string[] = [];
const online = (questions: unknown[], tests: unknown[] = [TEST_ROW]) =>
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(decodeURIComponent(url));
    return Response.json({ rows: url.includes("/tests/") ? tests : questions });
  });

/** As if the app was just opened. */
async function open() {
  vi.resetModules();
  return import("./test");
}

beforeEach(() => {
  saved.clear();
  asked.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
  });
});

it("loads the test with its own questions, and keeps it for when there is no internet", async () => {
  online(SAMPLE_QUESTIONS.map(row));
  const first = await open();
  expect(first.loadedTest.state.test).toBeNull();
  await first.loadTest();
  expect(first.loadedTest.state).toEqual({ test: LOADED, loading: false, problem: null });
  expect(asked[1]).toContain('{"method":"equal","attribute":"testId","values":["t1"]}');

  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
  const second = await open();
  await second.loadTest();
  expect(second.loadedTest.state).toEqual({ test: LOADED, loading: false, problem: "offline" });
});

it("refuses a test that is missing, has no time limit or has no questions", async () => {
  const questions = SAMPLE_QUESTIONS.map(row);
  for (const [tests, list, problem] of [
    [[], questions, "no public test"],
    [[{ ...TEST_ROW, minutes: null }], questions, "needs a time limit"],
    [[TEST_ROW], [], "no public questions"],
  ] as const) {
    online([...list], [...tests]);
    const { loadedTest, loadTest } = await open();
    await loadTest();
    expect(loadedTest.state.test).toBeNull();
    expect(loadedTest.state.problem).toContain(problem);
  }
  expect(saved.size).toBe(0);
});

it("names the question with a mistake, instead of leaving it out", async () => {
  const [good, bad] = SAMPLE_QUESTIONS.map(row);
  for (const tests of ["[{", "[]", '[{"args":[],"expected":true}]', '[{"args":["a"]}]']) {
    online([good, { ...bad, tests }]);
    const { loadedTest, loadTest } = await open();
    await loadTest();
    expect(loadedTest.state.test).toBeNull();
    expect(loadedTest.state.problem).toContain(`Question "${bad.$id}" has a mistake`);
  }
  expect(saved.size).toBe(0);
});

it("ignores saved data that isn't a test", async () => {
  const attempt = JSON.stringify({ state: { phase: "running", code: {} }, version: 1 }); // from an early version
  for (const key of ["quicktest.test", "quicktest.loadedTest"]) saved.set(key, attempt);
  expect((await open()).loadedTest.state.test).toBeNull();
  saved.set("quicktest.loadedTest", "{");
  expect((await open()).loadedTest.state.test).toBeNull();
  expect(saved.get("quicktest.test")).toBe(attempt);
});
