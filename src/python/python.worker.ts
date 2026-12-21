// Runs Python (Pyodide) off the main thread, so student code can't freeze the window.
// runner.ts terminates this worker when a case takes too long.

import { closeOff } from "./closeOff";
import harnessSource from "./harness.py?raw";
import type { CaseReply, CaseRequest, WorkerMessage } from "./protocol";

const scope = self as unknown as {
  location: Location;
  postMessage(message: WorkerMessage): void;
  onmessage: ((event: MessageEvent<CaseRequest>) => void) | null;
};

/** Kept here, because closeOff takes it from student code. */
const post = scope.postMessage.bind(scope) as (message: WorkerMessage) => void;

const PYODIDE_URL = new URL(`${import.meta.env.BASE_URL}pyodide/`, scope.location.href).href;

type RunCase = (code: string, method: string, args: string) => string;

async function start(): Promise<RunCase> {
  // Loaded at runtime from public/pyodide, not bundled by Vite.
  const { loadPyodide } = (await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`)) as typeof import("pyodide");
  const py = await loadPyodide({ indexURL: PYODIDE_URL });
  const space = py.toPy({ __name__: "harness" });
  py.runPython(harnessSource, { globals: space });
  const runCase = space.get("run_case") as RunCase;
  closeOff(globalThis);
  post({ type: "ready" });
  return runCase;
}

const ready = start();
ready.catch((e: unknown) => post({ type: "failed", message: String(e) }));

scope.onmessage = async ({ data }) => {
  let runCase: RunCase;
  try {
    runCase = await ready;
  } catch {
    return; // "failed" was already reported
  }
  try {
    const reply = JSON.parse(runCase(data.code, data.method, data.args)) as CaseReply;
    post({ type: "result", id: data.id, reply });
  } catch (e) {
    post({ type: "crashed", id: data.id, message: String(e) });
  }
};
