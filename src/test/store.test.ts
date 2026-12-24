import { SAMPLE_QUESTIONS } from "@/content/sampleQuestions";
import type { Question } from "@/content/types";
import { summarize } from "./history";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const saved = new Map<string, string>();
const testOf = (questions: Question[]) => ({ id: "t1", title: "My test", minutes: 45, idleAfterMinutes: 2, questions });
const SAMPLE = testOf(SAMPLE_QUESTIONS);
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
  expect(student.signInProblem("Priya", "22cs045", " 22CS045 ")).toBeNull();
  expect(student.signInProblem("Priya", "22cs045", "22cs046")).toContain("password is wrong");
  expect(student.signInProblem("Priya", "", "")).toContain("roll number");
});

it("needs a name, and keeps it in capitals until signing out", () => {
  for (const name of ["", "  ", "P", "1234", "<b>"]) expect(student.signInProblem(name, "22cs045", "22cs045")).toContain("name");
  for (const name of ["Priya S.", "D'Souza", "பிரியா"]) expect(student.signInProblem(name, "22cs045", "22cs045")).toBeNull();
  store.signIn("z26", "  priya   s. ");
  expect(student.student.state).toEqual({ roll: "Z26", name: "PRIYA S." });
  expect(saved.get("quicktest.round2.studentName")).toBe("PRIYA S.");
  store.signOut();
  expect(student.student.state).toEqual({ roll: null, name: "" });
  expect(saved.has("quicktest.round2.studentName")).toBe(false);
});

it("keeps each student's attempt apart", () => {
  store.signIn("a01");
  store.startTest(SAMPLE);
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
  store.startTest(SAMPLE);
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
  store.startTest(SAMPLE);
  expect(store.afterReopening(store.test.state).warnings).toMatchObject({ tab: 0, closed: 1 });
  store.leave("tab"); // the page hides as it closes
  expect(store.afterReopening(store.test.state)).toMatchObject({ warnings: { tab: 0, closed: 1 }, openWarning: "closed" });
});

const MIN = 60_000;

it("keeps a history, and tells idle time from active and away time", () => {
  store.signIn("e05");
  vi.advanceTimersByTime(MIN);
  store.startTest(SAMPLE);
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
  store.startTest(SAMPLE);
  vi.advanceTimersByTime(300 * MIN);
  store.submitTest("timeUp");
  expect(summarize(store.test.state.history)).toMatchObject({ totalMs: 45 * MIN, idleMs: 45 * MIN, activeMs: 0 });

  store.signIn("g07");
  store.startTest(SAMPLE);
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
  store.startTest(SAMPLE);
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

it("keeps the questions a test started with, apart from the attempt", () => {
  store.signIn("i09");
  store.startTest(testOf([])); // none loaded
  expect(store.test.state.phase).toBe("start");
  const [first, second, third] = SAMPLE_QUESTIONS;
  store.startTest(testOf([second, first]));
  const order = store.test.state.questions;
  store.startTest(testOf([third])); // already started
  store.restoreQuestions(testOf([third])); // nothing is missing
  expect(saved.get("quicktest.round2.attempt.I09")).not.toContain("hiddenTests");
  store.signOut();
  store.signIn("j10");
  expect(store.test.state.questions).toEqual([]);
  store.signIn("i09");
  const { phase, currentId, questions } = store.test.state;
  expect(phase).toBe("running");
  expect(questions).toEqual(order);
  expect(new Set(questions)).toEqual(new Set([first, second]));
  expect(currentId).toBe(questions[0].id);
});

it("lets a started test get lost questions back, with its code", () => {
  store.signIn("k11");
  store.startTest(SAMPLE);
  store.openQuestion("two-sum");
  store.setCode("two-sum", "mine");
  saved.delete("quicktest.round2.attemptQuestions.K11");
  store.signIn("k11");
  expect(store.test.state.questions).toEqual([]);
  store.restoreQuestions(SAMPLE);
  expect(store.test.state).toMatchObject({ phase: "running", currentId: "two-sum", code: { "two-sum": "mine" } });
  expect(store.test.state.questions).toHaveLength(5);
});

it("gives students the same questions in different orders", () => {
  const orders = new Set<string>();
  for (let i = 0; i < 40; i++) {
    store.signIn(`m${100 + i}`);
    store.startTest(SAMPLE);
    const ids = store.test.state.questions.map((q) => q.id);
    expect([...ids].sort()).toEqual(SAMPLE_QUESTIONS.map((q) => q.id).sort());
    orders.add(ids.join());
  }
  expect(orders.size).toBeGreaterThan(5);
});

it("uses the test's own title, time limit and idle limit, and keeps them", () => {
  store.signIn("n12");
  store.startTest({ ...SAMPLE, minutes: 180, idleAfterMinutes: 10 });
  vi.advanceTimersByTime(9 * MIN); // idle in a test with a shorter limit
  store.noteActivity();
  store.signOut();
  store.signIn("n12");
  expect(store.test.state.title).toBe("My test");
  vi.advanceTimersByTime(300 * MIN);
  store.submitTest("timeUp");
  expect(summarize(store.test.state.history)).toMatchObject({ totalMs: 180 * MIN, idleMs: 171 * MIN, activeMs: 9 * MIN });
});

it("gives a fresh attempt to someone with one from an older app, and leaves the old one alone", async () => {
  const old = JSON.stringify({ attemptId: "a".repeat(32), testId: "t1", phase: "done", code: { "two-sum": "old" } });
  saved.set("quicktest.student", "P13");
  saved.set("quicktest.attempt.P13", old);
  vi.resetModules(); // the app opens
  const { student: signedIn } = await import("@/student/student");
  const { test, signIn } = await import("./store");
  expect(signedIn.state.roll).toBeNull();
  signIn("p13");
  expect(test.state).toMatchObject({ phase: "start", attemptId: "", code: {} });
  expect(saved.get("quicktest.attempt.P13")).toBe(old);
});
