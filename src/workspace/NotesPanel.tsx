import { XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchNotes, useNotes } from "@/content/notes";

/** All the notes, the same for every question: finding the right one is up to the student. */
export function NotesPanel({ onClose }: { onClose: () => void }) {
  const notes = useNotes();
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const shown = searching ? searchNotes(notes, query) : notes;
  return (
    <section aria-label="Notes" className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center justify-between border-b pr-1 pl-4 text-sm">
        <h2 className="font-medium">Notes</h2>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close notes" title="Close notes (⌘J or Ctrl+J)">
          <XIcon />
        </Button>
      </div>
      <div className="border-b p-2">
        <Input type="search" aria-label="Search notes" placeholder="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div key={searching ? "search" : "all"} className="flex-1 space-y-8 overflow-y-auto p-4">
        {shown.map((markdown) => (
          <Markdown key={markdown}>{markdown}</Markdown>
        ))}
        {shown.length === 0 && <p className="text-sm text-muted-foreground">Nothing in the notes matches “{query.trim()}”.</p>}
      </div>
    </section>
  );
}
