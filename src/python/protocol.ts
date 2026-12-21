export interface CaseRequest {
  id: number;
  code: string;
  method: string;
  /** The arguments, as a JSON array. */
  args: string;
}

/** What harness.py returns: `value` is JSON, absent when `error` is set. */
export interface CaseReply {
  value?: string;
  error?: string;
  /** The code failed before the method was called, so every test would fail the same way. */
  codeError?: boolean;
  stdout: string;
}

export type WorkerMessage =
  | { type: "ready" }
  | { type: "failed"; message: string }
  | { type: "result"; id: number; reply: CaseReply }
  | { type: "crashed"; id: number; message: string };
