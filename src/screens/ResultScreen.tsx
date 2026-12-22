import { CheckCircleIcon, CircleNotchIcon, XCircleIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { WarningList } from "@/guard/WarningList";
import { totalWarnings } from "@/guard/warningTypes";
import { useStudentLabel } from "@/student/student";
import { TimeReport } from "./TimeReport";
import { gradeTest, signOut, useQuestions, useTest } from "@/test/store";

export function GradingScreen() {
  const problem = useTest((s) => s.problem);
  useEffect(() => void gradeTest(), []);
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-4 p-6 text-sm">
      {problem ? (
        <>
          <p role="alert">Python stopped working, so your test isn't marked yet. Your code is saved.</p>
          <p className="max-w-lg text-xs text-muted-foreground">{problem}</p>
          <Button onClick={() => void gradeTest()}>Try again</Button>
        </>
      ) : (
        <p role="status" className="flex items-center gap-2">
          <CircleNotchIcon className="size-4 animate-spin" /> Marking your test…
        </p>
      )}
    </main>
  );
}

export function ResultScreen() {
  const scores = useTest((s) => s.scores);
  const warnings = useTest((s) => s.warnings);
  const student = useStudentLabel();
  const title = useTest((s) => s.title);
  const questions = useQuestions();
  const rows = questions.map((q) => ({ q, passed: scores[q.id]?.passed ?? 0, total: q.tests.length + q.hiddenTests.length }));
  const solved = rows.filter((r) => r.passed === r.total).length;
  return (
    <main className="flex h-screen justify-center overflow-y-auto p-6">
      <div className="my-auto w-full max-w-lg space-y-6">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{title}, submitted by {student}</p>
          <h1 className="text-2xl font-semibold">
            {solved} of {rows.length} questions solved
          </h1>
        </div>
        <ul className="divide-y border-y text-sm">
          {rows.map(({ q, passed, total }, i) => (
            <li key={q.id} className="flex items-center gap-3 py-3">
              {passed === total ? (
                <CheckCircleIcon weight="fill" className="size-5 text-primary" aria-label="Solved" />
              ) : (
                <XCircleIcon className="size-5 text-muted-foreground" aria-label="Not solved" />
              )}
              <span className="flex-1">
                {i + 1}. {q.title}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {passed} of {total} tests passed
              </span>
            </li>
          ))}
        </ul>
        <TimeReport />
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Warnings: {totalWarnings(warnings)}</h2>
          <WarningList counts={warnings} />
        </section>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </div>
    </main>
  );
}
