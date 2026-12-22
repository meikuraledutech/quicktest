import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { duration } from "@/test/history";
import type { ReportDetails } from "@/test/report";
import { ThemeButton } from "@/theme/ThemeButton";
import { message } from "./App";
import { listProgress, questionTitles, testTitles, watchProgress, type ProgressRow } from "./backend";
import { downloadReport } from "./csv";
import { live, STATUS_LABELS, type Live, type Status } from "./live";
import { ReportPage } from "./ReportPage";
import { StudentPanel, type PanelView } from "./StudentPanel";

/** In case a live update was missed. */
const RELOAD_MS = 120_000;
const DAY_MS = 86_400_000;

export const dateTime = (at: string) => new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export const clockTime = (at: string | number) => new Date(at).toLocaleTimeString(undefined, { timeStyle: "short" });

export interface Student {
  row: ProgressRow;
  details: ReportDetails;
  now: Live;
}

const SORTS = {
  roll: { label: "Roll number", compare: (a: Student, b: Student) => a.row.roll.localeCompare(b.row.roll, undefined, { numeric: true }) },
  name: { label: "Name", compare: (a: Student, b: Student) => (a.row.name ?? "").localeCompare(b.row.name ?? "") },
  solved: { label: "Most solved", compare: (a: Student, b: Student) => b.row.solved - a.row.solved },
  idle: { label: "Most idle", compare: (a: Student, b: Student) => b.now.idleMs - a.now.idleMs },
  warnings: { label: "Most warnings", compare: (a: Student, b: Student) => b.row.warnings - a.row.warnings },
};
type Sort = keyof typeof SORTS;

const STATUS_COLORS: Record<Status, string> = {
  active: "bg-primary dark:bg-sidebar-primary",
  idle: "bg-amber-500",
  away: "bg-destructive",
  offline: "bg-muted-foreground",
  marking: "bg-muted-foreground",
  finished: "bg-foreground",
};

export function StatusText({ now }: { now: Live }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span className={cn("size-2 shrink-0 rounded-full", STATUS_COLORS[now.status])} />
      {STATUS_LABELS[now.status]}
      {now.statusMs > 0 && <span className="text-muted-foreground tabular-nums">{duration(now.statusMs)}</span>}
    </span>
  );
}

/** Rows by id, with when each one arrived. */
function useRows(everything: boolean) {
  const [rows, setRows] = useState<Record<string, { row: ProgressRow; heardAt: number }>>({});
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    const startedAt = Date.now();
    try {
      const list = await listProgress(everything ? null : new Date(Date.now() - DAY_MS));
      setRows((old) =>
        Object.fromEntries([
          // Heard from while the list was loading, so perhaps not in it.
          ...Object.entries(old).filter(([, { heardAt }]) => heardAt >= startedAt),
          ...list.map((row) => {
            const known = old[row.$id];
            const newer = known && known.row.$updatedAt >= row.$updatedAt;
            return [row.$id, newer ? known : { row, heardAt: Date.parse(row.$updatedAt) }] as const;
          }),
        ]),
      );
      setProblem(null);
    } catch (e) {
      setProblem(message(e));
    }
    setLoaded(true);
  }, [everything]);

  useEffect(() => {
    void load();
    const stop = watchProgress(
      (row) => setRows((old) => ({ ...old, [row.$id]: { row, heardAt: Date.now() } })),
      () => void load(),
    );
    const timer = setInterval(() => void load(), RELOAD_MS);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [load]);

  return { rows, loaded, problem };
}

function useClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function Progress({ onSignOut }: { onSignOut: () => void }) {
  const [everything, setEverything] = useState(false);
  const { rows, loaded, problem } = useRows(everything);
  const clock = useClock();
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [tests, setTests] = useState<Record<string, string>>({});
  const [reporting, setReporting] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("roll");
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<PanelView>("details");
  const openPanel = (id: string, view: PanelView) => {
    setOpenId(id);
    setView(view);
  };

  // Ids are shown without them.
  useEffect(() => {
    void questionTitles().then(setTitles, () => {});
    void testTitles().then(setTests, () => {});
  }, []);

  const students = useMemo(
    () =>
      Object.values(rows).map(({ row, heardAt }): Student => {
        const details = JSON.parse(row.details) as ReportDetails;
        return { row, details, now: live(row, details, heardAt, clock) };
      }),
    [rows, clock],
  );
  const shown = students
    .filter(({ row }) => `${row.roll}\n${row.name ?? ""}`.includes(search.trim().toUpperCase()))
    .sort((a, b) => SORTS[sort].compare(a, b) || SORTS.roll.compare(a, b));
  const count = (status: Status) => students.filter((s) => s.now.status === status).length;
  const open = students.find((s) => s.row.$id === openId);
  const cell = "px-3 py-2 text-left";
  const number = "px-3 py-2 text-right tabular-nums whitespace-nowrap";

  if (reporting) return <ReportPage students={students} titles={titles} tests={tests} onClose={() => setReporting(false)} />;

  return (
    <div className="flex h-screen flex-col text-sm">
      <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-b px-4 py-2">
        <h1 className="font-semibold">Live progress</h1>
        <p className="text-muted-foreground tabular-nums">
          {students.length} students: {(["active", "idle", "away", "offline", "finished"] as const).map((s) => `${count(s)} ${STATUS_LABELS[s].toLowerCase()}`).join(", ")}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <ThemeButton />
          <Button variant="ghost" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      </header>
      {problem && (
        <p role="alert" className="shrink-0 bg-destructive px-4 py-2 text-white">
          Couldn't get the latest progress. Trying again soon. ({problem})
        </p>
      )}
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-auto">
          <div className="flex flex-wrap items-center gap-4 p-4">
            <Input aria-label="Search names and roll numbers" placeholder="Search names and roll numbers" className="w-64" value={search} onChange={(e) => setSearch(e.target.value)} />
            <label className="flex items-center gap-2">
              Sort by
              <select className="h-8 border bg-background px-2" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                {Object.entries(SORTS).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={everything} onChange={(e) => setEverything(e.target.checked)} />
              Include tests started over a day ago
            </label>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" disabled={shown.length === 0} onClick={() => downloadReport(shown, titles)}>
                Download CSV
              </Button>
              <Button disabled={students.length === 0} onClick={() => setReporting(true)}>
                View report
              </Button>
            </div>
          </div>
          <table className="w-full border-y">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className={cell}>Roll number</th>
                <th className={cell}>Name</th>
                <th className={cell}>Status</th>
                <th className={number}>Solved</th>
                <th className={cell}>Working on</th>
                <th className={number}>Idle</th>
                <th className={number}>Warnings</th>
                <th className={number}>Time left</th>
                <th className={cell}>Finished</th>
                <th className={cell}>
                  <span className="sr-only">Logs</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {shown.map(({ row, details, now }) => (
                <tr key={row.$id} onClick={() => openPanel(row.$id, "details")} className={cn("cursor-pointer hover:bg-muted", row.$id === openId && "bg-muted")}>
                  <td className={cell}>
                    <button type="button" className="cursor-pointer font-medium underline-offset-4 hover:underline">
                      {row.roll}
                    </button>
                  </td>
                  <td className={cell}>{row.name}</td>
                  <td className={cell}>
                    <StatusText now={now} />
                  </td>
                  <td className={number}>
                    <span className="font-medium">{row.solved}</span> of {row.total}
                  </td>
                  <td className={cell}>
                    {row.phase === "running" && `${details.order.indexOf(row.currentId) + 1}. ${titles[row.currentId] ?? row.currentId}`}
                  </td>
                  <td className={number}>{duration(now.idleMs)}</td>
                  <td className={cn(number, row.warnings > 0 && "font-medium text-destructive")}>{row.warnings}</td>
                  <td className={number}>{row.phase === "running" && duration(now.leftMs)}</td>
                  <td className={cn(cell, "whitespace-nowrap tabular-nums")} title={row.finishedAt ? dateTime(row.finishedAt) : undefined}>
                    {row.finishedAt && clockTime(row.finishedAt)}
                    {details.finish === "timeUp" && <span className="text-muted-foreground"> Time ran out</span>}
                  </td>
                  <td className="px-3 py-1 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Logs of ${row.name || row.roll}`}
                      onClick={(e) => {
                        e.stopPropagation(); // the row opens the details
                        openPanel(row.$id, "logs");
                      }}
                    >
                      Logs
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="p-4 text-muted-foreground">
              {!loaded ? "Loading…" : students.length ? "No name or roll number matches." : "Nobody has started a test in the last day. Students appear here when they start."}
            </p>
          )}
        </main>
        {open && <StudentPanel key={open.row.$id} student={open} titles={titles} view={view} onView={setView} onClose={() => setOpenId(null)} />}
      </div>
    </div>
  );
}
