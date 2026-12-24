import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { SAMPLE_QUESTIONS } from "@/content/sampleQuestions";
// The function that receives the reports: its checks must accept what the app sends.
// @ts-expect-error plain JavaScript
import { check } from "../../appwrite/track/main.js";

const SEC = 1000;
const MIN = 60 * SEC;
const TEST = { id: "t1", title: "My test", minutes: 45, idleAfterMinutes: 2, questions: SAMPLE_QUESTIONS };
let store: typeof import("./store");
let report: typeof import("./report");
let network: typeof import("./network");
let sent: Record<string, any>[] = [];
let online = true;
let stop = () => {};

beforeAll(async () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
  vi.stubGlobal("fetch", async (_: string, { body }: { body: string }) => {
    if (!online) throw new TypeError("offline");
    sent.push(JSON.parse(body));
    return new Response(null, { status: 204 });
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.useFakeTimers();
  store = await import("./store");
  report = await import("./report");
  network = await import("./network");
});

let next = 100;
beforeEach(() => {
  sent = [];
  online = true;
  store.signIn(`r${next++}`, "Priya S.");
  stop = report.startReporting();
});
afterEach(() => stop());

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const last = () => sent[sent.length - 1];

it("sends nothing before the test, then a report the function accepts", async () => {
  await wait(MIN);
  expect(sent).toEqual([]);
  store.startTest(TEST);
  store.setCode("two-sum", "mine");
  await wait(2 * SEC);
  expect(sent).toHaveLength(1);
  expect(check(last()).problem).toBeUndefined();
  expect(last()).toMatchObject({ phase: "running", name: "PRIYA S.", testId: "t1", total: 5, solved: 0, tried: 1, warnings: 0, away: null });
  expect(last().leftMs).toBeGreaterThan(44 * MIN);
  expect(JSON.parse(last().code)).toEqual({ "two-sum": "mine" });
});

it("reports every 30 seconds during the test, without the code when it is the same", async () => {
  store.startTest(TEST);
  await wait(10 * SEC);
  expect(sent).toHaveLength(1);
  store.leave("tab");
  await wait(15 * SEC);
  expect(sent).toHaveLength(1);
  await wait(6 * SEC);
  expect(last()).toMatchObject({ away: "tab", warnings: 1 });
  store.comeBack();
  await wait(31 * SEC);
  expect(last().away).toBeNull();
  const before = sent.length;
  await wait(5 * MIN);
  expect(sent.length - before).toBe(10);
  expect(last().code).toBeUndefined();
  expect(last().quietMs).toBeGreaterThan(4 * MIN);
});

it("catches up after being offline", async () => {
  store.startTest(TEST);
  await wait(6 * SEC);
  online = false;
  store.setCode("two-sum", "written offline");
  await wait(5 * MIN);
  online = true;
  await wait(31 * SEC);
  expect(last().tried).toBe(1);
  const codes = sent.filter((r) => r.code).map((r) => JSON.parse(r.code));
  expect(codes).toEqual([{}, { "two-sum": "written offline" }]);
});

it("knows whether the internet works, and sends at once when it is back", async () => {
  store.startTest(TEST);
  await wait(6 * SEC);
  expect(network.network.state).toBe(true);
  online = false;
  store.leave("tab");
  await wait(26 * SEC);
  expect(network.network.state).toBe(false);
  online = true;
  await wait(11 * SEC); // the browser noticed nothing
  expect(network.network.state).toBe(true);
  online = false;
  store.comeBack();
  await wait(31 * SEC);
  const before = sent.length;
  online = true;
  network.setOnline(true); // the browser noticed
  await wait(2 * SEC);
  expect(sent.length).toBe(before + 1);
  expect(last().away).toBeNull();
});

it("sends the result even if the student signs out at once, then stops", async () => {
  store.startTest(TEST);
  await wait(6 * SEC);
  store.submitTest("submitted");
  const scores = Object.fromEntries(SAMPLE_QUESTIONS.map((q, i) => [q.id, { passed: i === 0 ? 3 : 0, total: 3 }]));
  store.test.setState((s) => ({ ...s, phase: "done", scores }));
  store.signOut();
  await wait(6 * SEC);
  expect(last()).toMatchObject({ phase: "done", solved: 1, leftMs: 0 });
  expect(Date.parse(last().finishedAt) - Date.parse(last().startedAt)).toBe(6 * SEC);
  expect(JSON.parse(last().details).finish).toBe("submitted");
  expect(check(last()).problem).toBeUndefined();
  const before = sent.length;
  await wait(5 * MIN);
  expect(sent.length).toBe(before);
});

it("sends when each question was solved, and when time ran out", async () => {
  store.startTest(TEST);
  const { startedAt } = report.makeReport(store.test.state, { roll: "R1", name: "" }, Date.now())!;
  const at = Date.parse(startedAt) + 5 * MIN;
  store.test.setState((s) => ({ ...s, solvedAt: { "two-sum": at } }));
  await wait(MIN);
  expect(last().finishedAt).toBeNull();
  expect(JSON.parse(last().details)).toMatchObject({ solvedAt: { "two-sum": at }, finish: null });
  await wait(60 * MIN); // past the end
  store.submitTest("timeUp");
  await wait(6 * SEC);
  expect(Date.parse(last().finishedAt) - Date.parse(startedAt)).toBe(45 * MIN);
  expect(JSON.parse(last().details).finish).toBe("timeUp");
  expect(check(last()).problem).toBeUndefined();
});

it("sends the whole log, and each page only when it changed", async () => {
  store.startTest(TEST);
  await wait(6 * SEC);
  expect(last().log[0].entries.map((e: { type: string }) => e.type)).toEqual(["signedIn", "started", "opened"]);
  online = false;
  for (let i = 0; i < 330; i++) store.recordBlocked("copy");
  await wait(2 * MIN);
  online = true;
  await wait(5 * MIN);
  const pages: Record<number, unknown[]> = {};
  for (const { log } of sent) for (const { page, entries } of log) pages[page] = entries;
  expect(Object.values(pages).flat()).toEqual(store.test.state.history);
  expect(Math.max(...sent.map((r) => r.log.length))).toBe(4);
  store.setCode("two-sum", "mine");
  await wait(31 * SEC);
  expect(last().log).toHaveLength(1);
  expect(last().log[0].entries.at(-1)).toMatchObject({ type: "wrote", questionId: "two-sum" });
  const checked = check(last());
  expect(checked.problem).toBeUndefined();
  expect(checked.log).toEqual(last().log);
  await wait(31 * SEC);
  expect(last().log).toEqual([]);
});

it("sends the code and the log at most every 2 minutes, and at once when the test ends", async () => {
  store.startTest(TEST);
  for (let i = 0; i < 20 * 60; i++) {
    store.setCode("two-sum", `version ${i}`);
    if (i % 10 === 0) store.recordBlocked("copy");
    await wait(SEC);
  }
  expect(sent.length).toBeLessThanOrEqual(41);
  expect(sent.filter((r) => r.code).length).toBeLessThanOrEqual(11);
  expect(sent.filter((r) => r.log.length > 0).length).toBeLessThanOrEqual(11);
  await wait(40 * SEC);
  store.setCode("two-sum", "last");
  store.submitTest("submitted");
  await wait(6 * SEC);
  expect(JSON.parse(last().code)).toEqual({ "two-sum": "last" });
  expect(last().log.at(-1).entries.at(-1).type).toBe("submitted");
});

it("refuses wrong reports", async () => {
  store.startTest(TEST);
  await wait(2 * SEC);
  const good = last();
  const { name: _name, finishedAt: _finishedAt, ...older } = good; // from an older app
  const { solvedAt: _solvedAt, finish: _finish, ...olderDetails } = JSON.parse(good.details);
  expect(check({ ...older, details: JSON.stringify(olderDetails) }).row).toMatchObject({ name: "", finishedAt: null });
  expect(check({ ...good, details: JSON.stringify({ ...olderDetails, solvedAt: { a: "x" } }) }).problem).toBe("details");
  for (const [name, value] of [
    ["id", "../../notes"], ["roll", "<b>"], ["name", "<b>"], ["finishedAt", "soon"], ["solved", -1], ["phase", "start"], ["details", "{"], ["details", "{}"], ["log", [{ page: 0, entries: [{ at: 1, type: "hacked" }] }]], ["log", [{ page: -1, entries: [] }]], ["code", "[1]"], ["code", '{"a":1}'],
  ]) {
    expect(check({ ...good, [name as string]: value }).problem).toBe(name);
  }
});

it("sends its version, and the function refuses older apps", async () => {
  store.startTest(TEST);
  await wait(2 * SEC);
  const { version, ...older } = last();
  expect(check(older).problem).toBe("version");
  expect(check({ ...older, version: "0.2.0" }).problem).toBe("version");
  expect(check({ ...older, version: "0.10.0" }).problem).toBeUndefined();
  expect(check({ ...older, version }).row.version).toBeUndefined(); // the table has no column for it
});
