import { beforeAll, expect, it, vi } from "vitest";
import { SAMPLE_QUESTIONS } from "@/content/sampleQuestions";
import type { TestCase } from "@/content/types";

let right = true;
vi.mock("./judge", async (original) => ({
  ...(await original<typeof import("./judge")>()),
  judge: async (_q: unknown, _code: string, cases: TestCase[]) => cases.map(() => ({ status: right ? "pass" : "wrong", stdout: "" })),
}));

let store: typeof import("./store");
beforeAll(async () => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
  vi.useFakeTimers();
  store = await import("./store");
});

it("locks a question once a check passes every test, and moves to the next open one", async () => {
  store.signIn("s01");
  store.startTest({ id: "t1", title: "My test", minutes: 45, idleAfterMinutes: 2, questions: SAMPLE_QUESTIONS });
  const get = () => store.test.state;
  const ids = get().questions.map((q) => q.id);
  const [id, second] = ids;
  store.setCode(id, "first");
  await store.runCurrent("run"); // only the visible tests
  right = false;
  await store.runCurrent("check");
  expect(get()).toMatchObject({ currentId: id, solvedAt: {} });
  right = true;
  const now = Date.now();
  await store.runCurrent("check");
  expect(get()).toMatchObject({ currentId: second, status: { [id]: "solved" }, solvedAt: { [id]: now } });

  store.openQuestion(id);
  store.setCode(id, "changed");
  store.resetCode(id);
  expect(get()).toMatchObject({ currentId: second, status: { [id]: "solved" }, code: { [id]: "first" } });
  store.signOut();
  store.signIn("s01"); // still locked
  store.openQuestion(id);
  expect(get().currentId).toBe(second);

  const last = ids[ids.length - 1];
  store.openQuestion(last);
  await store.runCurrent("check"); // none after it: back to the first open one
  expect(get().currentId).toBe(second);
  expect(store.nextOpen(get(), second, -1)).toBeUndefined();
  for (let i = 2; i < ids.length; i++) await store.runCurrent("check");
  expect(Object.values(get().status)).toEqual(ids.map(() => "solved"));
  const events = get().history.length;
  await store.runCurrent("check"); // nothing left to check
  expect(get().history).toHaveLength(events);
});
