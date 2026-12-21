import { beforeEach, expect, it, vi } from "vitest";

/** Enough of the Storage API, with entries as own keys like in a browser. */
function storage(entries: Record<string, string> = {}) {
  const store = { ...entries } as Record<string, string>;
  const hidden = (value: unknown) => ({ value, enumerable: false });
  return Object.defineProperties(store, {
    getItem: hidden((k: string) => store[k] ?? null),
    setItem: hidden((k: string, v: string) => void (store[k] = v)),
    removeItem: hidden((k: string) => void delete store[k]),
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.stubGlobal("sessionStorage", storage());
});

it("takes over the saved entries once, and not again after a reload", async () => {
  const local = storage({ "quicktest.student": "OLD", "quicktest.attempt.OLD": "x", other: "kept" });
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("__QUICKTEST__", { entries: { "quicktest.student": "A01" }, moved: true });
  const first = await import("./savedState");
  expect(first.movedHere).toBe(true);
  expect({ ...local }).toEqual({ "quicktest.student": "A01", other: "kept" });
  expect(JSON.parse(first.savedEntries())).toEqual({ "quicktest.student": "A01" });

  localStorage.setItem("quicktest.student", "NEWER");
  vi.resetModules();
  const reloaded = await import("./savedState");
  expect(reloaded.movedHere).toBe(false);
  expect(localStorage.getItem("quicktest.student")).toBe("NEWER");
});

it("leaves localStorage alone when nothing was saved or handed over", async () => {
  vi.stubGlobal("localStorage", storage({ "quicktest.student": "A01" }));
  vi.stubGlobal("__QUICKTEST__", { entries: null, moved: false });
  const { movedHere, keepsFile } = await import("./savedState");
  expect([movedHere, keepsFile]).toEqual([false, true]);
  expect(localStorage.getItem("quicktest.student")).toBe("A01");
  vi.resetModules();
  vi.stubGlobal("__QUICKTEST__", undefined);
  expect((await import("./savedState")).keepsFile).toBe(false);
});
