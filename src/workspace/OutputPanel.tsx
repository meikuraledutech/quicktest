import { CheckCircleIcon, CircleNotchIcon, XCircleIcon } from "@phosphor-icons/react";
import type { Json, Question, TestCase } from "@/content/types";
import type { CaseOutcome } from "@/test/judge";
import { countPassed } from "@/test/judge";
import { useTest } from "@/test/store";
import { showAnswer, showArgs } from "./show";

function Mark({ ok }: { ok: boolean }) {
  return ok ? (
    <CheckCircleIcon weight="fill" className="size-4 text-primary dark:text-sidebar-primary" />
  ) : (
    <XCircleIcon weight="fill" className="size-4 text-destructive" />
  );
}

function Row({ label, children, bad }: { label: string; children: string; bad?: boolean }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`code-scroll min-w-0 overflow-x-auto font-mono whitespace-pre ${bad ? "text-destructive" : ""}`}>{children}</dd>
    </>
  );
}

const RESULT: Record<CaseOutcome["status"], string> = {
  pass: "passed",
  wrong: "wrong answer",
  error: "error",
  timeout: "stopped after 5 seconds",
  skipped: "not run, because an earlier test stopped the code",
};

function Case({ question, test, outcome, number }: { question: Question; test: TestCase; outcome: CaseOutcome; number: number }) {
  return (
    <li className="space-y-2 py-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Mark ok={outcome.status === "pass"} />
        Test {number}: {RESULT[outcome.status]}
      </p>
      <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 pl-6 text-xs">
        <Row label="Input">{showArgs(question, test)}</Row>
        <Row label="Expected">{showAnswer(question, test.expected)}</Row>
        {outcome.got !== undefined && (
          <Row label={question.printed ? "You printed" : "Your answer"} bad={outcome.status === "wrong"}>
            {showAnswer(question, JSON.parse(outcome.got) as Json)}
          </Row>
        )}
        {outcome.error && <Row label="Error" bad>{outcome.error}</Row>}
        {outcome.stdout && !question.printed && <Row label="Printed">{outcome.stdout.trimEnd()}</Row>}
      </dl>
    </li>
  );
}

export function OutputPanel({ question }: { question: Question }) {
  const output = useTest((s) => s.outputs[question.id]);
  const cases = [...question.tests, ...question.hiddenTests];
  const busy = useTest((s) => s.busy);
  const problem = useTest((s) => s.problem);
  return (
    <section aria-label="Output" className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center gap-3 border-b px-4 text-sm">
        <h2 className="font-medium">Output</h2>
        <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {busy ? (
            <>
              <CircleNotchIcon className="size-3.5 animate-spin" /> Running…
            </>
          ) : (
            output && !output.error && `${countPassed(output.tests)} of ${output.tests.length} tests passed`
          )}
        </p>
      </div>
      <div className="flex-1 overflow-y-auto px-4">
        {problem ? (
          <div role="alert" className="space-y-1 py-3 text-sm">
            <p>Python stopped working. Your code is saved. Press Run to try again.</p>
            <p className="text-xs text-muted-foreground">{problem}</p>
          </div>
        ) : output?.error ? (
          <p role="alert" className="my-3 bg-destructive/10 p-3 font-mono text-xs break-words whitespace-pre-wrap text-destructive">
            {output.error}
          </p>
        ) : output ? (
          <ul className="divide-y">
            {output.tests.map((outcome, i) => (
              <Case key={i} question={question} test={cases[i]} outcome={outcome} number={i + 1} />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-sm text-muted-foreground">
            Run tries your code on the examples. Check also runs the hidden tests, and shows them here.
          </p>
        )}
      </div>
    </section>
  );
}
