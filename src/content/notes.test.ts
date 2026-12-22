import { beforeEach, expect, it, vi } from "vitest";

const saved = new Map<string, string>();
const online = (rows: unknown[]) => vi.stubGlobal("fetch", async () => Response.json({ rows }));
const always = () => true;

/** As if the app was just opened. */
async function open() {
  vi.resetModules();
  return import("./notes");
}

beforeEach(() => {
  saved.clear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
  });
});

it("searches all the notes", async () => {
  const { notes, searchNotes } = await open();
  expect(searchNotes(notes.state, "enumerate")).toHaveLength(2);
  expect(searchNotes(notes.state, "STACK pop")[0]).toContain("stack.pop()");
  expect(searchNotes(notes.state, "zzz")).toEqual([]);
});

it("shows the loaded notes, and keeps them for when there is no internet", async () => {
  online([{ title: "Loops", body: "Go round.\n" }]);
  const first = await open();
  await first.loadNotes(always);
  expect(first.notes.state).toEqual(["# Loops\n\nGo round."]);

  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
  const second = await open();
  await second.loadNotes(always);
  expect(second.notes.state).toEqual(["# Loops\n\nGo round."]);
});

it("keeps the built-in notes when none can be loaded", async () => {
  const { notes, loadNotes } = await open();
  const builtIn = notes.state;
  expect(builtIn).toHaveLength(11);
  online([]);
  await loadNotes(always);
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 403 }));
  await loadNotes(always);
  expect(notes.state).toBe(builtIn);
  expect(saved.size).toBe(0);
});

it("doesn't change the notes if the test started while they were loading", async () => {
  online([{ title: "Loops", body: "Go round." }]);
  const { notes, loadNotes } = await open();
  await loadNotes(() => false);
  expect(notes.state).toHaveLength(11);
  expect(saved.size).toBe(0);
});
