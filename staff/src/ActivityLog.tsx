import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { duration, inOrder, type HistoryEvent } from "@/test/history";
import { describe, passed, questionStats } from "@/test/log";
import { message } from "./App";
import { readLog, watchLog, type LogRow } from "./backend";

/** Changes arrive live. This is in case one was missed. */
const RELOAD_MS = 30_000;

function useLog(attemptId: string) {
  const [pages, setPages] = useState<Record<number, LogRow>>({});
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    const add = (rows: LogRow[]) => {
      if (!current) return;
      setPages((old) => {
        const next = { ...old };
        for (const row of rows) if (!next[row.page] || next[row.page].$updatedAt <= row.$updatedAt) next[row.page] = row;
        return next;
      });
    };
    const load = () =>
      readLog(attemptId)
        .then(add)
        .then(() => setProblem(null), (e) => setProblem(message(e)))
        .then(() => setLoaded(true));
    const stop = watchLog(attemptId, (row) => add([row]));
    void load();
    const timer = setInterval(() => void load(), RELOAD_MS);
    return () => {
      current = false;
      stop();
      clearInterval(timer);
    };
  }, [attemptId]);
  const history = useMemo(
    () => inOrder(Object.values(pages).sort((a, b) => a.page - b.page).flatMap((row) => JSON.parse(row.entries) as HistoryEvent[])),
    [pages],
  );
  return { history, loaded, problem };
}

const clock = (at: number) => new Date(at).toLocaleTimeString(undefined, { timeStyle: "medium" });

/** `now`: until when to count time, by the student's clock. */
export function ActivityLog({ attemptId, order, titles, now }: { attemptId: string; order: string[]; titles: Record<string, string>; now: number }) {
  const { history, loaded, problem } = useLog(attemptId);
  const number = (id: string) => order.indexOf(id) + 1;
  const name = (id: string) => `question ${number(id)} (${titles[id] ?? id})`;
  const stats = questionStats(history, now);
  return (
    <>
      <section className="space-y-3">
        <h3 className="font-semibold">Time on each question</h3>
        {stats.length > 0 && (
          <div className="max-h-64 overflow-y-auto border-y">
            <table className="w-full tabular-nums">
              <thead className="sticky top-0 bg-background text-left text-muted-foreground">
                <tr>
                  <th className="py-1.5 font-normal">Question</th>
                  <th className="py-1.5 pl-3 text-right font-normal">Time</th>
                  <th className="py-1.5 pl-3 text-right font-normal">Runs</th>
                  <th className="py-1.5 pr-2 pl-3 text-right font-normal">Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y border-t">
                {stats.map(({ id, ms, runs, failed }) => (
                  <tr key={id}>
                    <td className="py-1.5">
                      {number(id)}. {titles[id] ?? id}
                    </td>
                    <td className="py-1.5 pl-3 text-right whitespace-nowrap">{duration(ms)}</td>
                    <td className="py-1.5 pl-3 text-right">{runs}</td>
                    <td className={cn("py-1.5 pr-2 pl-3 text-right", failed > 0 && "text-destructive")}>{failed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="space-y-3">
        <h3 className="font-semibold">Activity, newest first</h3>
        {problem && (
          <p role="alert" className="text-destructive">
            Couldn't get the activity. Trying again soon. ({problem})
          </p>
        )}
        {history.length > 0 ? (
          <ol className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-y py-2">
            {[...history].reverse().map((event, i) => {
              const right = passed(event);
              return (
                <li key={history.length - i} className="contents">
                  <time dateTime={new Date(event.at).toISOString()} className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {clock(event.at)}
                  </time>
                  <span className={cn("min-w-0 break-words", right === true && "text-primary dark:text-sidebar-primary", right === false && "text-destructive")}>
                    {describe(event, name)}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          !problem && <p className="text-muted-foreground">{loaded ? "Nothing yet. Older versions of the app don't send this." : "Loading…"}</p>
        )}
      </section>
    </>
  );
}
