import type { Question } from "@/content/types";
import { WARNING_LABELS } from "@/guard/warningTypes";
import { duration, inOrder, summarize, type HistoryEvent } from "@/test/history";
import { useQuestions, useTest } from "@/test/store";

const dateTime = (at?: number) =>
  at === undefined ? "Not recorded" : new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });
const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { timeStyle: "medium" });

function describe({ type, ms = 0, questionId, result }: HistoryEvent, questions: Question[]): string {
  const number = questions.findIndex((q) => q.id === questionId) + 1;
  switch (type) {
    case "signedIn":
      return "Signed in";
    case "started":
      return "Started the test";
    case "opened":
      return `Opened question ${number}`;
    case "ran":
      return `Ran question ${number}: ${result}`;
    case "checked":
      return `Checked question ${number}: ${result}`;
    case "reset":
      return `Reset the code of question ${number}`;
    case "returned":
      return `Came back after ${duration(ms)}`;
    case "idle":
      return `Idle for ${duration(ms)}`;
    case "submitted":
      return "Submitted the test";
    case "timeUp":
      return "Time ran out, test submitted";
    case "signedOut":
      return "Signed out";
    default:
      return WARNING_LABELS[type];
  }
}

export function TimeReport() {
  const questions = useQuestions();
  const history = useTest((s) => s.history);
  const time = summarize(history);
  const rows = [
    ["Signed in", dateTime(time.signedInAt)],
    ["Started", dateTime(time.startedAt)],
    ["Finished", dateTime(time.finishedAt)],
    ["Total time", duration(time.totalMs)],
    ["Active", duration(time.activeMs)],
    ["Idle", duration(time.idleMs)],
    ["Outside the test window", duration(time.awayMs)],
  ];
  return (
    <section className="space-y-3 text-sm">
      <h2 className="font-semibold">Time</h2>
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className="text-right tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary className="cursor-pointer font-medium">Full history ({history.length})</summary>
        <ol className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          {inOrder(history).map((event, i) => (
            <li key={i} className="contents">
              <time dateTime={new Date(event.at).toISOString()} className="text-muted-foreground tabular-nums">
                {clock(event.at)}
              </time>
              <span>{describe(event, questions)}</span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
