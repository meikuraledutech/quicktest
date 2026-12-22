// The report for showing to others: findings, charts and a list of students. Prints to PDF.

import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadReport } from "./csv";
import { findings, median, minutesTaken, notes, questionStats, ranked, solvedBins, testsPassed, timeBins, warningBins, type Bin, type Outcome, type QuestionStats } from "./insights";
import type { Student } from "./Progress";

const OUTCOMES: { key: Outcome; label: string; color: string }[] = [
  { key: "solved", label: "Solved", color: "bg-(--viz-solved)" },
  { key: "started", label: "Started, not solved", color: "bg-(--viz-started)" },
  { key: "untouched", label: "Not started", color: "bg-(--viz-untouched)" },
];
const longDate = (at: number) => new Date(at).toLocaleDateString(undefined, { dateStyle: "long" });
const minutes = (m: number | null) => (m === null ? "–" : `${Math.round(m)} min`);

interface Props {
  students: Student[];
  titles: Record<string, string>;
  tests: Record<string, string>;
  onClose: () => void;
}

export function ReportPage({ students, titles, tests, onClose }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [unfinished, setUnfinished] = useState(false);
  const [names, setNames] = useState(true);
  const title = (id: string) => titles[id] ?? id;

  // Different tests have different questions, so each gets its own report. The most taken one comes first.
  const testIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { row } of students) counts.set(row.testId, (counts.get(row.testId) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }, [students]);
  const testId = chosen !== null && testIds.includes(chosen) ? chosen : testIds[0];
  const everyone = students.filter((s) => s.row.testId === testId);
  const waiting = everyone.filter((s) => s.now.status !== "finished").length;
  const group = ranked(unfinished ? everyone : everyone.filter((s) => s.now.status === "finished"));
  const repeated = group.length - new Set(group.map((s) => s.row.roll)).size;

  const n = group.length;
  const total = Math.max(0, ...group.map((s) => s.row.total));
  const average = n ? group.reduce((sum, s) => sum + s.row.solved, 0) / n : 0;
  const dates = group.map((s) => Date.parse(s.row.startedAt));
  const [from, to] = n ? [longDate(Math.min(...dates)), longDate(Math.max(...dates))] : ["", ""];
  const times = timeBins(group);
  const warnings = warningBins(group);

  return (
    <div className="report mx-auto max-w-5xl space-y-8 p-6 text-sm print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center gap-4 border-b pb-4 print:hidden">
        <Button variant="outline" onClick={onClose}>
          Back to live progress
        </Button>
        {testIds.length > 1 && (
          <label className="flex items-center gap-2">
            Test
            <select className="h-8 max-w-60 border bg-background px-2" value={testId} onChange={(e) => setChosen(e.target.value)}>
              {testIds.map((id) => (
                <option key={id} value={id}>
                  {tests[id] ?? id}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={unfinished} onChange={(e) => setUnfinished(e.target.checked)} />
          Include unfinished tests
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} />
          Show the student list
        </label>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" disabled={!n} onClick={() => downloadReport(group, titles)}>
            Download CSV
          </Button>
          <Button disabled={!n} onClick={() => window.print()}>
            Print or save as PDF
          </Button>
        </div>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{tests[testId] ?? "Test"} report</h1>
        <p className="text-muted-foreground">
          {from}
          {to !== from && ` to ${to}`}
          {waiting > 0 && ` · ${waiting} unfinished ${waiting === 1 ? "test is" : "tests are"} ${unfinished ? "included, so results may change" : "not included"}`}
          {repeated > 0 && ` · ${repeated} repeated ${repeated === 1 ? "attempt" : "attempts"} under the same roll number`}
        </p>
      </header>

      {n === 0 ? (
        <p>Nobody has finished this test yet. Tick “Include unfinished tests” to see results so far.</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4 print:grid-cols-4">
            <Tile label={unfinished ? "Students" : "Students finished"} value={`${n}`} />
            <Tile label="Average questions solved" value={average.toFixed(1)} more={`of ${total}`} />
            <Tile label="Solved everything" value={`${group.filter((s) => s.row.total > 0 && s.row.solved === s.row.total).length}`} more={`of ${n}`} />
            <Tile label="Typical time taken (median)" value={minutes(median(group.map(minutesTaken).filter((m) => m !== null)))} />
          </dl>

          <Section title="What stands out">
            <ul className="list-disc space-y-1.5 pl-5 text-base">
              {findings(group, title).map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </Section>

          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 print:grid-cols-2">
            <Section title="How many questions students solved" about="Students, by number of questions solved">
              <Columns bins={solvedBins(group)} unit="solved" />
            </Section>
            {times.length > 0 && (
              <Section title="How long students took" about="Students, by minutes from start to finish">
                <Columns bins={times} unit="minutes" />
              </Section>
            )}
          </div>

          <Section title="How each question went" about="Hardest first. The number is the share of students who solved it.">
            <Questions questions={questionStats(group)} title={title} />
          </Section>

          <Section title="Warnings" about="Students who had each kind at least once. A warning alone doesn't prove cheating.">
            {warnings.some((w) => w.count) ? <Bars bins={warnings} of={n} /> : <p>Nobody had a warning.</p>}
          </Section>

          {names && <Students students={group} />}
        </>
      )}
    </div>
  );
}

function Tile({ label, value, more }: { label: string; value: string; more?: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-semibold">
        {value} {more && <span className="text-base font-normal text-muted-foreground">{more}</span>}
      </dd>
    </div>
  );
}

function Section({ title, about, children }: { title: string; about?: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {about && <p className="text-muted-foreground">{about}</p>}
      </div>
      {children}
    </section>
  );
}

/** Shown on hover and keyboard focus of the `group` around it. */
function Tip({ children }: { children: ReactNode }) {
  return (
    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md group-hover:block group-focus-visible:block print:hidden">
      {children}
    </span>
  );
}

function Columns({ bins, unit }: { bins: Bin[]; unit: string }) {
  const most = Math.max(1, ...bins.map((b) => b.count));
  return (
    <ol className="flex">
      {bins.map(({ label, count }) => {
        const text = `${label} ${unit}: ${count} ${count === 1 ? "student" : "students"}`;
        return (
          <li key={label} tabIndex={0} aria-label={text} className="group relative min-w-0 flex-1 text-center tabular-nums">
            <Tip>{text}</Tip>
            <div className="flex h-44 flex-col items-center justify-end border-b border-muted-foreground/50">
              {count > 0 && <span className="mb-1 font-medium">{count}</span>}
              <div className="w-3/5 max-w-6 rounded-t-[4px] bg-(--viz-solved) group-hover:opacity-80" style={{ height: `${(count / most) * 85}%` }} />
            </div>
            <span className="mt-1.5 block text-xs whitespace-nowrap text-muted-foreground">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Questions({ questions, title }: { questions: QuestionStats[]; title: (id: string) => string }) {
  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {OUTCOMES.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-2">
            <span className={cn("size-3 rounded-[3px]", color)} />
            {label}
          </li>
        ))}
      </ul>
      <ul className="space-y-1">
        {questions.map((q) => {
          const text = OUTCOMES.map(({ key, label }) => `${label}: ${q[key]}`).join(" · ");
          return (
            <li key={q.id} tabIndex={0} aria-label={`${title(q.id)}. ${text}`} className="group flex break-inside-avoid items-center gap-4 py-1">
              <span className="w-2/5 max-w-72 shrink-0">{title(q.id)}</span>
              <span className="relative flex h-4 flex-1 gap-0.5">
                <Tip>{text}</Tip>
                {OUTCOMES.filter(({ key }) => q[key] > 0).map(({ key, color }) => (
                  <span key={key} className={cn("last:rounded-r-[4px]", color)} style={{ flex: `${q[key]} 0 0` }} />
                ))}
              </span>
              <span className="w-10 shrink-0 text-right font-medium tabular-nums">{Math.round((100 * q.solved) / q.students)}%</span>
            </li>
          );
        })}
      </ul>
      <details className="print:hidden">
        <summary className="cursor-pointer text-muted-foreground">Show the numbers</summary>
        <table className="mt-2 w-full border-y">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Question</th>
              {OUTCOMES.map(({ key, label }) => (
                <th key={key} className="px-3 py-2 text-right">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {questions.map((q) => (
              <tr key={q.id}>
                <td className="px-3 py-2">{title(q.id)}</td>
                {OUTCOMES.map(({ key }) => (
                  <td key={key} className="px-3 py-2 text-right tabular-nums">
                    {q[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function Bars({ bins, of }: { bins: Bin[]; of: number }) {
  return (
    <ul className="space-y-1">
      {bins.map(({ label, count }) => (
        <li key={label} tabIndex={0} aria-label={`${label}: ${count} of ${of} students`} className="group flex items-center gap-4 py-1">
          <span className="w-2/5 max-w-72 shrink-0">{label}</span>
          <span className="relative flex flex-1 items-center gap-2">
            <Tip>
              {count} of {of} students
            </Tip>
            <span className="h-4 rounded-r-[4px] bg-(--viz-solved)" style={{ width: `${(count / of) * 90}%` }} />
            <span className="font-medium tabular-nums">{count}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Students({ students }: { students: Student[] }) {
  const cell = "px-3 py-2 text-left print:px-1.5 print:py-1.5";
  const number = "px-3 py-2 text-right tabular-nums whitespace-nowrap print:px-1.5 print:py-1.5";
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Students</h2>
        <p className="text-muted-foreground">Most questions solved first, then most tests passed, then quickest.</p>
      </div>
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full border-y print:text-xs">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className={cn(cell, "whitespace-nowrap")}>Roll number</th>
              <th className={cn(cell, "min-w-36")}>Name</th>
              <th className={number}>Solved</th>
              <th className={number}>Tests passed</th>
              <th className={number}>Time taken</th>
              <th className={number}>Idle</th>
              <th className={number}>Away</th>
              <th className={number}>Warnings</th>
              <th className={cell}>Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {students.map((student) => {
              const { row, now } = student;
              const tests = testsPassed(student);
              return (
                <tr key={row.$id} className="break-inside-avoid">
                  <td className={cn(cell, "font-medium whitespace-nowrap")}>{row.roll}</td>
                  <td className={cell}>{row.name}</td>
                  <td className={number}>
                    {row.solved} of {row.total}
                  </td>
                  <td className={number}>{tests && tests.total > 0 ? `${Math.round((100 * tests.passed) / tests.total)}%` : "–"}</td>
                  <td className={number}>{minutes(minutesTaken(student))}</td>
                  <td className={number}>{minutes(now.idleMs / 60_000)}</td>
                  <td className={number}>{minutes(now.awayMs / 60_000)}</td>
                  <td className={number}>{row.warnings}</td>
                  <td className={cell}>{notes(student).join(". ")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
