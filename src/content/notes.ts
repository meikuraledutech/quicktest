// The notes beside the editor. They come from Appwrite, so they can change without a new build. The
// last ones loaded are kept on this computer, and the files in ./notes are used until there are any.

import { createStore, useSelector } from "@tanstack/react-store";

/** Public: anyone may read the notes, and Appwrite refuses writes from the app. */
const ROWS_URL = "https://sgp.cloud.appwrite.io/v1/tablesdb/quicktest/tables/notes/rows";
const PROJECT = "6b28f7180019d4ab4979";
const TIMEOUT_MS = 10_000;

/** Starts with "quicktest.", so on Windows the exam's own process gets the same notes. See savedState.ts. */
const KEY = "quicktest.notes";

const files = import.meta.glob<string>("./notes/*.md", { query: "?raw", import: "default", eager: true });

/** Each note is Markdown, starting with its own "# Title". */
const BUILT_IN: string[] = Object.values(files).map((text) => text.trim());

const isNotes = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length > 0 && value.every((note) => typeof note === "string");

function savedNotes(): string[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return isNotes(saved) ? saved : null;
  } catch {
    return null;
  }
}

export const notes = createStore<string[]>(savedNotes() ?? BUILT_IN);
export const useNotes = () => useSelector(notes, (all) => all);

async function fetchNotes(): Promise<string[]> {
  const queries = [
    { method: "orderAsc", attribute: "position" },
    { method: "limit", values: [500] },
  ];
  const search = new URLSearchParams(queries.map((query) => ["queries[]", JSON.stringify(query)]));
  const response = await fetch(`${ROWS_URL}?${search}`, {
    headers: { "X-Appwrite-Project": PROJECT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Appwrite answered ${response.status}`);
  const { rows } = (await response.json()) as { rows: { title: string; body: string }[] };
  return rows.map(({ title, body }) => `# ${title}\n\n${body.trim()}`);
}

/** Gets the latest notes. `mayChange` is asked once they arrive: they stay the same during a test. */
export async function loadNotes(mayChange: () => boolean) {
  try {
    const latest = await fetchNotes();
    // No notes at all is a mistake on our side, so keep the ones we have.
    if (!isNotes(latest)) throw new Error("There are no public notes");
    if (!mayChange()) return;
    notes.setState(() => latest);
    localStorage.setItem(KEY, JSON.stringify(latest));
  } catch (e) {
    console.warn("Couldn't load the notes, so the ones on this computer are used.", e);
  }
}

/** The sections that contain all the words typed. */
export function searchNotes(all: string[], query: string): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return all.flatMap((note) => {
    const title = note.slice(0, note.indexOf("\n"));
    return note.split(/^(?=## )/m).filter((section) => {
      const text = `${title}\n${section}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  });
}
