import { XIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { WarningList } from "@/guard/WarningList";
import { duration } from "@/test/history";
import { ActivityLog } from "./ActivityLog";
import { message } from "./App";
import { readCode } from "./backend";
import { clockTime, dateTime, StatusText, type Student } from "./Progress";

/** The app sends the code every 2 minutes. Looking more often shows it soon after it arrives. */
const CODE_EVERY_MS = 30_000;

export type PanelView = "details" | "logs";
const VIEWS = { details: "Details", logs: "Logs" };

interface Props {
  student: Student;
  titles: Record<string, string>;
  view: PanelView;
  onView: (view: PanelView) => void;
  onClose: () => void;
}

export function StudentPanel({ student, titles, view, onView, onClose }: Props) {
  const { row, details, now } = student;
  const [code, setCode] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);

  // Also once the phase changes: the last code comes with the final result.
  useEffect(() => {
    const load = () =>
      readCode(row.$id).then(
        (latest) => {
          setCode(latest);
          setProblem(null);
        },
        (e) => setProblem(message(e)),
      );
    void load();
    const timer = setInterval(() => void load(), CODE_EVERY_MS);
    return () => clearInterval(timer);
  }, [row.$id, row.phase]);

  const startedAt = Date.parse(row.startedAt);
  /** By the student's clock. Not counting the idle time or lost signal now. */
  const studentNow = (details.endsAt ?? 0) - now.leftMs - now.statusMs;
  /** Compared with the start, so it's right even if the student's clock isn't. */
  function solveTime(id: string) {
    const at = details.solvedAt?.[id];
    const score = details.scores[id];
    const solved = score ? score.passed === score.total : details.status[id] === "solved";
    return at !== undefined && solved ? `${clockTime(at)}, ${duration(at - startedAt)} after starting` : null;
  }

  function result(id: string) {
    const score = details.scores[id];
    if (score) return `${score.passed} of ${score.total} tests passed`;
    const status = details.status[id];
    return status ? { solved: "Solved", tried: "Started" }[status] : "Not started";
  }

  return (
    <aside aria-label={row.roll} className="flex w-[30rem] max-w-full shrink-0 flex-col border-l">
      <div className="flex items-center gap-4 border-b py-2 pr-2 pl-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words">{row.name || row.roll}</h2>
          {row.name && <p className="text-muted-foreground">{row.roll}</p>}
        </div>
        <StatusText now={now} />
        <Button variant="ghost" size="sm" className="ml-auto" onClick={onClose} aria-label="Close">
          <XIcon />
        </Button>
      </div>
      <div className="flex gap-1 border-b px-2 py-1.5">
        {(Object.keys(VIEWS) as PanelView[]).map((key) => (
          <Button key={key} variant={key === view ? "secondary" : "ghost"} size="sm" aria-pressed={key === view} onClick={() => onView(key)}>
            {VIEWS[key]}
          </Button>
        ))}
      </div>
      {view === "logs" && (
        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          <ActivityLog attemptId={row.$id} order={details.order} titles={titles} now={studentNow} />
        </div>
      )}
      {/* Hidden, not removed, so opened code stays open. */}
      <div hidden={view !== "details"} className="flex-1 space-y-6 overflow-y-auto p-4">
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 tabular-nums">
          <dt>Started</dt>
          <dd className="text-right">{dateTime(row.startedAt)}</dd>
          {row.finishedAt && (
            <>
              <dt>{details.finish === "timeUp" ? "Time ran out" : "Submitted"}</dt>
              <dd className="text-right">{dateTime(row.finishedAt)}</dd>
              <dt>Time taken</dt>
              <dd className="text-right">{duration(Date.parse(row.finishedAt) - startedAt)}</dd>
            </>
          )}
          <dt>Solved</dt>
          <dd className="text-right">
            {row.solved} of {row.total}
          </dd>
          <dt>Started but not solved</dt>
          <dd className="text-right">{row.tried}</dd>
          <dt>Idle</dt>
          <dd className="text-right">{duration(now.idleMs)}</dd>
        </dl>
        <section className="space-y-3">
          <h3 className="font-semibold">Warnings: {row.warnings}</h3>
          <WarningList counts={details.warnings} />
        </section>
        <section className="space-y-3">
          <h3 className="font-semibold">Questions</h3>
          {problem && (
            <p role="alert" className="text-destructive">
              Couldn't get the code. ({problem})
            </p>
          )}
          <ul className="divide-y border-y">
            {details.order.map((id, i) => {
              const line = (
                <span className="inline-flex w-[calc(100%-1.25rem)] gap-3 align-top">
                  <span className="flex-1">
                    {i + 1}. {titles[id] ?? id}
                    {solveTime(id) && <span className="block text-xs text-muted-foreground tabular-nums">Solved at {solveTime(id)}</span>}
                  </span>
                  <span className="text-muted-foreground tabular-nums">{result(id)}</span>
                </span>
              );
              return (
                <li key={id} className="py-2">
                  {code[id] === undefined ? (
                    <div className="-mr-4 pl-4">{line}</div>
                  ) : (
                    <details>
                      <summary className="cursor-pointer">{line}</summary>
                      <pre className="code-scroll mt-2 overflow-x-auto bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre">{code[id]}</pre>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </aside>
  );
}
