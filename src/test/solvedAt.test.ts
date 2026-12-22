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

it("notes when a check first passes, and again only after an edit", async () => {
  store.signIn("s01");
  store.startTest({ id: "t1", title: "My test", minutes: 45, idleAfterMinutes: 2, questions: SAMPLE_QUESTIONS });
  const { currentId: id } = store.test.state;
  const solvedAt = () => store.test.state.solvedAt[id];
  store.setCode(id, "first");
  await store.runCurrent("run"); // only the visible tests
  expect(solvedAt()).toBeUndefined();
  right = false;
  await store.runCurrent("check");
  expect(solvedAt()).toBeUndefined();
  right = true;
  const first = Date.now();
  await store.runCurrent("check");
  expect(solvedAt()).toBe(first);
  vi.advanceTimersByTime(60_000);
  await store.runCurrent("check"); // still solved
  expect(solvedAt()).toBe(first);
  store.setCode(id, "second");
  await store.runCurrent("check");
  expect(solvedAt()).toBe(first + 60_000);
  store.resetCode(id);
  expect(solvedAt()).toBeUndefined();
});
