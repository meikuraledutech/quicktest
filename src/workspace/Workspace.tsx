import { NotebookIcon, PlayIcon } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useState } from "react";
import { usePanelRef, type Layout } from "react-resizable-panels";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { CodeEditor } from "@/editor/CodeEditor";
import { useExamMode } from "@/guard/examMode";
import { useActivity } from "@/guard/useActivity";
import { useGuard } from "@/guard/useGuard";
import { Warnings } from "@/guard/Warnings";
import { startPython } from "@/python/runner";
import { codeFor, findQuestion, runCurrent, setCode, useTest } from "@/test/store";
import { Celebration } from "./Celebration";
import { NotesPanel } from "./NotesPanel";
import { OutputPanel } from "./OutputPanel";
import { QuestionPanel } from "./QuestionPanel";
import { QuestionStrip } from "./QuestionStrip";
import { ResetCode } from "./ResetCode";
import { TopBar } from "./TopBar";

const CLOSED_NOTES_PX = 40;

function savedLayout(name: string): Layout | undefined {
  try {
    return JSON.parse(localStorage.getItem(`quicktest.layout.${name}`) ?? "") as Layout;
  } catch {
    return undefined;
  }
}
const saveLayout = (name: string) => (layout: Layout) =>
  localStorage.setItem(`quicktest.layout.${name}`, JSON.stringify(layout));

const NOTES_PERCENT = 25;
/** Closed notes are narrower than this on any screen, and open ones are wider. */
const CLOSED_NOTES_PERCENT = 6;

/** The columns as they are with the notes open, so that opening them again gives them their old width. */
function withNotesOpen(layout: Layout): Layout {
  if (layout.notes > CLOSED_NOTES_PERCENT) return layout;
  const before = savedLayout("columns")?.notes ?? 0;
  const notes = before > CLOSED_NOTES_PERCENT ? before : NOTES_PERCENT;
  return { ...layout, notes, work: layout.work - (notes - layout.notes) };
}
function savedColumns() {
  const layout = savedLayout("columns");
  return layout && withNotesOpen(layout);
}
const saveColumns = (layout: Layout) => saveLayout("columns")(withNotesOpen(layout));

/** Instead of a solved question: usually only once they are all solved. */
function Locked() {
  const allSolved = useTest((s) => s.questions.every((q) => s.status[q.id] === "solved"));
  return (
    <main className="flex flex-1 items-center justify-center p-6 text-center text-sm">
      {allSolved ? "You solved every question. Press Submit test to finish." : "This question is solved and locked. Choose another one on the left."}
    </main>
  );
}

export function Workspace() {
  const question = findQuestion(useTest((s) => s.currentId));
  const code = useTest((s) => codeFor(s, question));
  const busy = useTest((s) => s.busy);
  const locked = useTest((s) => s.status[question.id] === "solved");
  const notes = usePanelRef();
  useGuard(useExamMode());
  useActivity();
  const [notesOpen, setNotesOpen] = useState(false);
  const [columns] = useState(savedColumns);
  const [rows] = useState(() => savedLayout("rows"));

  useEffect(() => {
    startPython().catch(() => {}); // Run reports it, and tries again
  }, []);

  // Closed each time the test opens. Not a size of its own, so the panel knows how wide to open.
  useLayoutEffect(() => notes.current?.collapse(), [notes]);

  const toggleNotes = () => (notes.current?.isCollapsed() ? notes.current.expand() : notes.current?.collapse());

  useEffect(() => {
    // Capture, so these win over the editor's own shortcuts.
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || document.querySelector('[role="alertdialog"]')) return;
      if (e.key === "Enter") void runCurrent(e.shiftKey ? "check" : "run");
      else if (e.key.toLowerCase() === "j" && !e.shiftKey) toggleNotes();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      <Warnings />
      <Celebration />
      <div className="flex min-h-0 flex-1">
        <QuestionStrip />
        {locked ? (
          <Locked />
        ) : (
          <ResizablePanelGroup className="min-w-0 flex-1" defaultLayout={columns} onLayoutChanged={saveColumns}>
            <ResizablePanel id="question" defaultSize="27%" minSize={220}>
              <QuestionPanel question={question} />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="work" defaultSize="48%" minSize={320}>
              <ResizablePanelGroup orientation="vertical" defaultLayout={rows} onLayoutChanged={saveLayout("rows")}>
                <ResizablePanel id="code" defaultSize="60%" minSize={140}>
                  <section aria-label="Code" className="flex h-full flex-col">
                    <div className="flex h-10 shrink-0 items-center gap-2 border-b pr-2 pl-4 text-sm">
                      <h2 className="mr-auto font-medium">main.py</h2>
                      <ResetCode question={question} />
                      <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => void runCurrent("run")} title="⌘Enter or Ctrl+Enter">
                        <PlayIcon /> Run
                      </Button>
                      <Button size="sm" disabled={busy !== null} onClick={() => void runCurrent("check")} title="⌘⇧Enter or Ctrl+Shift+Enter">
                        Check
                      </Button>
                    </div>
                    <div className="min-h-0 flex-1">
                      <CodeEditor id={question.id} code={code} onChange={(value) => setCode(question.id, value)} />
                    </div>
                  </section>
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel id="output" defaultSize="40%" minSize={100}>
                  <OutputPanel question={question} />
                </ResizablePanel>
              </ResizablePanelGroup>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel
              id="notes"
              panelRef={notes}
              defaultSize={`${NOTES_PERCENT}%`}
              minSize={220}
              collapsible
              collapsedSize={CLOSED_NOTES_PX}
              onResize={(size) => setNotesOpen(size.inPixels > CLOSED_NOTES_PX + 1)}
            >
              {/* Hidden, not removed, so a search survives closing the panel. */}
              <div hidden={!notesOpen} className="h-full">
                <NotesPanel onClose={toggleNotes} />
              </div>
              {!notesOpen && (
                <button
                  type="button"
                  onClick={toggleNotes}
                  title="Open notes (⌘J or Ctrl+J)"
                  className="flex h-full w-full cursor-pointer flex-col items-center gap-2 pt-3 text-sm outline-none hover:bg-muted focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <NotebookIcon className="size-4" />
                  <span className="[writing-mode:vertical-rl]">Notes</span>
                </button>
              )}
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
    </div>
  );
}
