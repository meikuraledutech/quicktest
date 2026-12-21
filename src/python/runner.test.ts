import { beforeEach, expect, it, vi } from "vitest";
import type { CaseRequest, WorkerMessage } from "./protocol";

/** Answers with the case's code: "crash", "crash once" or anything else. */
class FakeWorker {
  static made = 0;
  static crashes = 0;
  static starts = true;
  onmessage: ((event: { data: WorkerMessage }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  constructor() {
    FakeWorker.made++;
    this.reply(FakeWorker.starts ? { type: "ready" } : { type: "failed", message: "no wasm" });
  }
  reply(data: WorkerMessage) {
    queueMicrotask(() => this.onmessage?.({ data }));
  }
  postMessage({ id, code }: CaseRequest) {
    const crash = code === "crash" || (code === "crash once" && FakeWorker.crashes === 0);
    if (crash) FakeWorker.crashes++;
    this.reply(crash ? { type: "crashed", id, message: "stack" } : { type: "result", id, reply: { value: "1", stdout: "" } });
  }
  terminate() {}
}

let runner: typeof import("./runner");

beforeEach(async () => {
  vi.stubGlobal("Worker", FakeWorker);
  vi.resetModules();
  Object.assign(FakeWorker, { made: 0, crashes: 0, starts: true });
  runner = await import("./runner");
});

const request = (code: string, session = "run") => ({ code, method: "f", args: "[]", session });

it("reports code that crashes Python, and runs the next case", async () => {
  expect(await runner.runCase(request("crash"))).toEqual({ kind: "crashed", message: "stack" });
  expect(FakeWorker.crashes).toBe(2); // tried again on a fresh Python
  expect(await runner.runCase(request("fine"))).toMatchObject({ kind: "done" });
});

it("forgives a crash that doesn't happen again", async () => {
  expect(await runner.runCase(request("crash once"))).toMatchObject({ kind: "done" });
});

it("fails, instead of blaming the code, when Python can't start", async () => {
  FakeWorker.starts = false;
  await expect(runner.runCase(request("fine"))).rejects.toThrow("no wasm");
  FakeWorker.starts = true;
  expect(await runner.runCase(request("fine"))).toMatchObject({ kind: "done" });
});

it("gives each session a Python of its own", async () => {
  await runner.startPython(); // started early, and used by the first session
  await runner.runCase(request("fine", "run"));
  await runner.runCase(request("fine", "run"));
  expect(FakeWorker.made).toBe(1);
  await runner.runCase(request("fine", "check 1"));
  await runner.runCase(request("fine", "check 1"));
  expect(FakeWorker.made).toBe(2);
  await runner.runCase(request("fine", "run"));
  expect(FakeWorker.made).toBe(3);
});
