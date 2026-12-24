import { beforeEach, expect, it, vi } from "vitest";
import { isOlder, VERSION } from "@/version";
import { SAMPLE_QUESTIONS } from "./sampleQuestions";

const TEST_ROW = { $id: "t1", title: "My test", minutes: 180, idleAfterMinutes: 2, position: 1, minVersion: "0.1.0" };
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
  asked.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

it("loads the test with its own questions, and not without internet", async () => {
  online(SAMPLE_QUESTIONS.map(row));
  const first = await open();
  expect(first.loadedTest.state.test).toBeNull();
  await first.loadTest();
  expect(first.loadedTest.state).toEqual({ test: LOADED, loading: false, problem: null, needs: null });
  expect(asked[1]).toContain('{"method":"equal","attribute":"testId","values":["t1"]}');

  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
  await first.loadTest(); // the start screen again
  expect(first.loadedTest.state).toEqual({ test: null, loading: false, problem: "offline", needs: null });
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
});

it("gives the test only to an app that is new enough", async () => {
  const notice = { ...TEST_ROW, $id: "old-version", position: 0, minVersion: null }; // for apps that don't check
  for (const [minVersion, needs] of [[VERSION, null], ["0.0.9", null], ["99.0.0", "99.0.0"]] as const) {
    online(SAMPLE_QUESTIONS.map(row), [notice, { ...TEST_ROW, minVersion }]);
    const { loadedTest, loadTest } = await open();
    await loadTest();
    expect(loadedTest.state.needs).toBe(needs);
    expect(loadedTest.state.test).toEqual(needs ? null : LOADED);
  }
  expect(isOlder("0.9.0", "0.10.0")).toBe(true);
  expect(isOlder("0.10.0", "0.9.0")).toBe(false);
});
