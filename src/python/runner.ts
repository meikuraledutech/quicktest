// Main-thread side of the Python worker. Python can't be interrupted from inside a stuck
// loop, so a case that runs too long has its worker terminated and a fresh one started.

import type { CaseReply, CaseRequest, WorkerMessage } from "./protocol";

const CASE_LIMIT_MS = 5000;
const START_LIMIT_MS = 60_000;

export type CaseRun = { kind: "done"; reply: CaseReply } | { kind: "timeout" } | { kind: "crashed"; message: string };

/** Python didn't start: an app problem, never the student's mark. */
export class PythonUnavailable extends Error {}

let worker: Worker | null = null;
let ready: Promise<Worker> | null = null;
/** The session that has used this worker. null: nobody yet. */
let usedBy: string | null = null;
let queue: Promise<unknown> = Promise.resolve();
let nextId = 0;

function stop() {
  worker?.terminate();
  worker = null;
  ready = null;
  usedBy = null;
}

/** Starts Python if it isn't running. Call early: loading takes a moment. */
export function startPython(): Promise<Worker> {
  ready ??= new Promise<Worker>((resolve, reject) => {
    const w = new Worker(new URL("./python.worker.ts", import.meta.url), { type: "module" });
    worker = w;
    const fail = (message: string) => {
      clearTimeout(timer);
      stop(); // so the next call tries again
      reject(new PythonUnavailable(message));
    };
    const timer = setTimeout(() => fail("Python took too long to start"), START_LIMIT_MS);
    w.onerror = (e) => fail(e.message || "Python failed to start");
    w.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "ready") {
        clearTimeout(timer);
        resolve(w);
      } else if (data.type === "failed") fail(data.message);
    };
  });
  return ready;
}

interface Case extends Omit<CaseRequest, "id"> {
  /** Cases share a Python only within a session: student code can leave things behind in it, such
   *  as the hidden inputs it was given, or a changed `json` module. */
  session: string;
}

async function send({ session, ...request }: Case): Promise<CaseRun> {
  if (usedBy !== null && usedBy !== session) stop();
  const w = await startPython();
  usedBy = session;
  const id = ++nextId;
  return new Promise((resolve) => {
    const replacePython = () => {
      clearTimeout(timer);
      stop();
      startPython().catch(() => {}); // reported by the next case that needs it
    };
    const crash = (message: string) => {
      replacePython();
      resolve({ kind: "crashed", message });
    };
    const timer = setTimeout(() => {
      replacePython();
      resolve({ kind: "timeout" });
    }, CASE_LIMIT_MS);
    w.onerror = (e) => crash(e.message || "Python stopped working");
    w.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "result" && data.id === id) {
        clearTimeout(timer);
        resolve({ kind: "done", reply: data.reply });
      } else if (data.type === "crashed" && data.id === id) crash(data.message);
    };
    w.postMessage({ id, ...request } satisfies CaseRequest);
  });
}

/** A crash gets one more try on a fresh Python, in case an earlier case broke the old one. */
async function sendTwice(request: Case): Promise<CaseRun> {
  const run = await send(request);
  return run.kind === "crashed" ? send(request) : run;
}

/** Runs one case. Cases queue up, so grading can start while a check is still going. */
export function runCase(request: Case): Promise<CaseRun> {
  const run = queue.then(() => sendTwice(request));
  queue = run.catch(() => {});
  return run;
}
