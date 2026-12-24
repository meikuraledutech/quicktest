import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { openQuestion, useQuestions, useTest } from "@/test/store";
import { cn } from "@/lib/utils";

const LABEL = { solved: "solved and locked", tried: "started", none: "not started" };

/** With many questions, Next can open one whose number is out of view. */
const showInStrip = (button: HTMLElement | null) => button?.scrollIntoView({ block: "nearest" });

export function QuestionStrip() {
  const questions = useQuestions();
  const currentId = useTest((s) => s.currentId);
  const status = useTest((s) => s.status);
  return (
    <nav aria-label="Questions" className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r py-2">
      {questions.map((q, i) => {
        const state = status[q.id] ?? "none";
        const current = q.id === currentId;
        const label = `${i + 1}. ${q.title}, ${LABEL[state]}`;
        return (
          <button
            key={q.id}
            ref={current ? showInStrip : undefined}
            type="button"
            title={label}
            aria-label={label}
            aria-current={current || undefined}
            disabled={state === "solved"}
            onClick={() => openQuestion(q.id)}
            className={cn(
              "relative flex size-9 shrink-0 cursor-pointer items-center justify-center text-sm tabular-nums outline-none enabled:hover:bg-muted disabled:cursor-not-allowed focus-visible:ring-1 focus-visible:ring-ring",
              state === "none" && "text-muted-foreground",
              state === "solved" && "text-primary dark:text-sidebar-primary",
              current && "bg-primary text-primary-foreground enabled:hover:bg-primary dark:text-primary-foreground",
            )}
          >
            {state === "solved" ? <HugeiconsIcon icon={Tick02Icon} strokeWidth={2.5} className="solved-tick size-6" /> : i + 1}
            {state === "tried" && <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-current" />}
          </button>
        );
      })}
    </nav>
  );
}
