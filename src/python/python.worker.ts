// Runs Python (Pyodide) off the main thread, so student code can't freeze the window.
// runner.ts terminates this worker when a case takes too long.

import harnessSource from "./harness.py?raw";
import type { CaseReply, CaseRequest, WorkerMessage } from "./protocol";

const scope = self as unknown as {
  location: Location;
  postMessage(message: WorkerMessage): void;
  onmessage: ((event: MessageEvent<CaseRequest>) => void) | null;
};

const PYODIDE_URL = new URL(`${import.meta.env.BASE_URL}pyodide/`, scope.location.href).href;

type RunCase = (code: string, method: string, args: string) => string;

async function start(): Promise<RunCase> {
  // Loaded at runtime from public/pyodide, not bundled by Vite.
  const { loadPyodide } = (await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`)) as typeof import("pyodide");
  const py = await loadPyodide({ indexURL: PYODIDE_URL });
  const space = py.toPy({ __name__: "harness" });
  py.runPython(harnessSource, { globals: space });
  scope.postMessage({ type: "ready" });
  return space.get("run_case") as RunCase;
}

const ready = start();
ready.catch((e: unknown) => scope.postMessage({ type: "failed", message: String(e) }));

scope.onmessage = async ({ data }) => {
  let runCase: RunCase;
  try {
    runCase = await ready;
  } catch {
    return; // "failed" was already reported
  }
  try {
    const reply = JSON.parse(runCase(data.code, data.method, data.args)) as CaseReply;
    scope.postMessage({ type: "result", id: data.id, reply });
  } catch (e) {
    scope.postMessage({ type: "crashed", id: data.id, message: String(e) });
  }
};
