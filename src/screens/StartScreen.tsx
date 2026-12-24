import { Button } from "@/components/ui/button";
import { useLoadedTest } from "@/content/test";
import { useExamMode } from "@/guard/examMode";
import { ExamModeSwitch } from "@/guard/ExamModeSwitch";
import { useStudentLabel } from "@/student/student";
import { LoadTest } from "./LoadTest";
import { signOut, startTest } from "@/test/store";
import { ThemeButton } from "@/theme/ThemeButton";

/** 90 gives "1 hour 30 minutes". */
function timeLimit(minutes: number): string {
  const part = (n: number, unit: string) => (n ? [`${n} ${unit}${n === 1 ? "" : "s"}`] : []);
  return [...part(Math.floor(minutes / 60), "hour"), ...part(minutes % 60, "minute")].join(" ");
}

export function StartScreen() {
  const student = useStudentLabel();
  const { test, loading } = useLoadedTest();
  const known = loading ? null : test;
  const examMode = useExamMode();
  return (
    <main className="flex h-screen items-center justify-center p-6">
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <ExamModeSwitch />
        <ThemeButton />
      </div>
      <div className="w-full max-w-md space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{known?.title ?? "Quick Test"}</h1>
          <p className="text-sm text-muted-foreground">
            {known && `Time: ${timeLimit(known.minutes)}. `}Signed in as {student}.
          </p>
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          <li>This is an open-book test. You can search the notes beside your code.</li>
          <li>Run tries the test cases you can see. Check also tries the hidden ones, and shows them to you.</li>
          <li>Once a question passes every test in Check, it is locked. You can't open it or change its code again.</li>
          <li>Stay in this window. Switching tabs, windows or apps is recorded.</li>
          {examMode && <li>The screen locks when you start, until you submit or time runs out.</li>}
          <li>Copy and paste are off.</li>
          <li>
            Your teachers can follow your progress and code while you work. They also see a log of what you do: questions you open, when you write, run
            or check code, errors, warnings and idle time.
          </li>
          <li>Your code saves as you type.</li>
          <li>The timer keeps going if you close the app. At zero, your test is submitted.</li>
        </ul>
        <LoadTest>
          {(test) => (
            <Button size="lg" onClick={() => startTest(test)}>
              Start test: {test.questions.length} questions
            </Button>
          )}
        </LoadTest>
        <Button size="lg" variant="ghost" onClick={signOut}>
          Sign out
        </Button>
      </div>
    </main>
  );
}
