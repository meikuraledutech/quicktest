// Locks the screen while the test runs in exam mode. The locking itself is in src-tauri/src/lockdown.rs.

import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { keepsFile, savedEntries } from "@/lib/savedState";
import { student } from "@/student/student";
import { test, useTest } from "@/test/store";
import { setExamMode, useExamMode } from "./examMode";

const RETRY_MS = 1000;
const SAVE_AFTER_MS = 300;

/** Returns why the screen isn't locked when it should be, or null. */
export function useLockdown(): string | null {
  const running = useTest((s) => s.phase === "running");
  const endsAt = useTest((s) => s.endsAt);
  const locked = useExamMode() && running;
  const [problem, setProblem] = useState<string | null>(null);

  // No unlocking on cleanup: each run sends the whole state, so a re-run doesn't flash the desktop.
  useEffect(() => {
    if (!isTauri()) return;
    let current = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const send = async () => {
      try {
        await invoke("set_lockdown", { locked, endsAt, saved: savedEntries() });
        if (current) setProblem(null);
      } catch (e) {
        if (!current) return;
        setProblem(String(e));
        retry = setTimeout(send, RETRY_MS);
      }
    };
    void send();
    return () => {
      current = false;
      clearTimeout(retry);
    };
  }, [locked, endsAt]);

  // Keeps the file up to date, so a crash or power cut loses nothing.
  useEffect(() => {
    if (!isTauri() || !keepsFile) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      timer ??= setTimeout(() => {
        timer = undefined;
        invoke("save_state", { saved: savedEntries() }).catch((e) => console.error(e));
      }, SAVE_AFTER_MS);
    };
    const watching = [test.subscribe(save), student.subscribe(save)];
    return () => {
      clearTimeout(timer);
      watching.forEach((w) => w.unsubscribe());
    };
  }, []);

  // The emergency keys, only in debug builds of the app.
  useEffect(() => {
    if (!isTauri()) return;
    const stop = listen("lockdown-released", () => setExamMode(false));
    return () => void stop.then((off) => off());
  }, []);

  return locked ? problem : null;
}
