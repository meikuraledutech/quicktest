import { summarize } from "./history";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const saved = new Map<string, string>();
let store: typeof import("./store");
let student: typeof import("@/student/student");

beforeAll(async () => {
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
  vi.useFakeTimers();
  student = await import("@/student/student");
  store = await import("./store");
});
beforeEach(() => saved.clear());

it("accepts the roll number as the password, in any case", () => {
  expect(student.signInProblem("22cs045", " 22CS045 ")).toBeNull();
  expect(student.signInProblem("22cs045", "22cs046")).toContain("password is wrong");
  expect(student.signInProblem("", "")).toContain("roll number");
});

it("keeps each student's attempt apart", () => {
  store.signIn("a01");
  store.startTest();
  store.setCode("two-sum", "mine");
  store.signOut();
  store.signIn("b02");
  expect(store.test.state).toMatchObject({ phase: "start", code: {} });
  store.signOut();
  store.signIn("A01");
  expect(store.test.state).toMatchObject({ phase: "running", code: { "two-sum": "mine" } });
});

it("counts each type, once per absence, and only during the test", () => {
  store.signIn("c03");
  store.leave("tab");
  expect(store.test.state.warnings.tab).toBe(0);
  store.startTest();
  store.leave("window"); // switching tab reports both, moments apart
  store.leave("tab");
  vi.advanceTimersByTime(7000);
  store.comeBack();
  store.comeBack();
  expect(store.test.state).toMatchObject({ warnings: { tab: 1, window: 0 }, away: null, openWarning: "tab" });
  store.recordBlocked("copy");
  store.recordBlocked("paste");
  store.recordBlocked("paste");
  store.leave("window");
  vi.advanceTimersByTime(3000);
  store.leave("tab"); // much later: still the same absence, of the first type
  store.submitTest("submitted");
  expect(store.test.state).toMatchObject({
    phase: "grading",
    warnings: { tab: 1, window: 1, closed: 0, copy: 1, paste: 2 },
    openWarning: null,
  });
  expect(summarize(store.test.state.history).awayMs).toBe(10000);
});

it("counts closing the app once, as closing", () => {
  store.signIn("d04");
  expect(store.afterReopening(store.test.state).warnings.closed).toBe(0);
  store.startTest();
  expect(store.afterReopening(store.test.state).warnings).toMatchObject({ tab: 0, closed: 1 });
  store.leave("tab"); // the page hides as it closes
  expect(store.afterReopening(store.test.state)).toMatchObject({ warnings: { tab: 0, closed: 1 }, openWarning: "closed" });
});

const MIN = 60_000;

it("keeps a history, and tells idle time from active and away time", () => {
  store.signIn("e05");
  vi.advanceTimersByTime(MIN);
  store.startTest();
  vi.advanceTimersByTime(MIN); // under the limit: thinking, not idle
  store.noteActivity();
  vi.advanceTimersByTime(10 * MIN);
  store.noteActivity(); // idle 10
  store.noteActivity();
  vi.advanceTimersByTime(3 * MIN);
  store.leave("window"); // idle 3, then away 4
  vi.advanceTimersByTime(4 * MIN);
  store.comeBack();
  vi.advanceTimersByTime(MIN);
  store.submitTest("submitted");
  const { history } = store.test.state;
  expect(history.map((e) => e.type)).toEqual(["signedIn", "started", "opened", "idle", "idle", "window", "returned", "submitted"]);
  const time = summarize(history);
  expect(time).toMatchObject({ totalMs: 19 * MIN, idleMs: 13 * MIN, awayMs: 4 * MIN, activeMs: 2 * MIN });
  expect(time.startedAt! - time.signedInAt!).toBe(MIN);
});

it("stops counting when the test ends, even if the app was closed or left idle", () => {
  store.signIn("f06");
  store.startTest();
  vi.advanceTimersByTime(300 * MIN);
  store.submitTest("timeUp");
  expect(summarize(store.test.state.history)).toMatchObject({ totalMs: 45 * MIN, idleMs: 45 * MIN, activeMs: 0 });

  store.signIn("g07");
  store.startTest();
  vi.advanceTimersByTime(5 * MIN);
  store.noteActivity();
  const reopened = store.afterReopening(store.test.state);
  store.test.setState(() => reopened);
  vi.advanceTimersByTime(300 * MIN);
  store.submitTest("timeUp");
  expect(summarize(store.test.state.history)).toMatchObject({ totalMs: 45 * MIN, idleMs: 5 * MIN, awayMs: 40 * MIN });
});

it("resets one question to its template, and leaves the others", () => {
  store.signIn("h08");
  store.startTest();
  const { currentId } = store.test.state;
  const question = store.findQuestion(currentId);
  store.setCode(currentId, "mine");
  store.setCode("another", "kept");
  store.resetCode(currentId);
  const { state } = store.test;
  expect(store.codeFor(state, question)).toBe(question.starter);
  expect(state.status[currentId]).toBeUndefined();
  expect(state.code.another).toBe("kept");
  expect(state.history[state.history.length - 1]).toMatchObject({ type: "reset", questionId: currentId });
  store.submitTest("submitted");
  store.setCode(currentId, "mine");
  store.resetCode(currentId); // too late
  expect(store.test.state.code[currentId]).toBe("mine");
});
