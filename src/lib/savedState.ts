// On Windows the exam runs in a second process with its own localStorage, so the app hands the saved
// entries over in a file (src-tauri/src/saved.rs). Must be imported before anything reads localStorage.

interface Handed {
  /** null: nothing saved yet, so this window's own localStorage stands. */
  entries: Record<string, string> | null;
  moved: boolean;
}

const PREFIX = "quicktest.";
const TAKEN = "handover-taken"; // in sessionStorage, which a reload keeps but a new window doesn't

const handed = (globalThis as { __QUICKTEST__?: Handed }).__QUICKTEST__;

const savedKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX));

/** Returns whether this is the first load. After a reload, localStorage is newer than what was handed over. */
function take({ entries }: Handed): boolean {
  if (sessionStorage.getItem(TAKEN)) return false;
  if (entries) {
    savedKeys().forEach((key) => localStorage.removeItem(key));
    Object.entries(entries).forEach(([key, value]) => localStorage.setItem(key, value));
  }
  sessionStorage.setItem(TAKEN, "yes");
  return true;
}

/** The app moved the test to another desktop itself: not the student closing it. */
export const movedHere = handed !== undefined && take(handed) && handed.moved;
/** Whether the app keeps the saved entries in a file. */
export const keepsFile = handed !== undefined;

export const savedEntries = () => JSON.stringify(Object.fromEntries(savedKeys().map((key) => [key, localStorage.getItem(key)])));
