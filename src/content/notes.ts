const files = import.meta.glob<string>("./notes/*.md", { query: "?raw", import: "default", eager: true });

/** Every note, one after another. Each file starts with its own "# Title". */
export const NOTES: string[] = Object.values(files).map((text) => text.trim());

const SECTIONS = NOTES.flatMap((note) => {
  const title = note.slice(0, note.indexOf("\n"));
  return note.split(/^(?=## )/m).map((markdown) => ({ markdown, text: `${title}\n${markdown}`.toLowerCase() }));
});

/** The sections that contain all the words typed. */
export function searchNotes(query: string): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return SECTIONS.filter((s) => words.every((word) => s.text.includes(word))).map((s) => s.markdown);
}
