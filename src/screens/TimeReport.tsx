import { duration, inOrder, summarize } from "@/test/history";
import { describe } from "@/test/log";
import { useQuestions, useTest } from "@/test/store";

const dateTime = (at?: number) =>
  at === undefined ? "Not recorded" : new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });
const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { timeStyle: "medium" });

export function TimeReport() {
  const questions = useQuestions();
  const history = useTest((s) => s.history);
  const time = summarize(history);
  const name = (id: string) => `question ${questions.findIndex((q) => q.id === id) + 1}`;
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
              <span>{describe(event, name)}</span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
