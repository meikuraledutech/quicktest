import { Button } from "@/components/ui/button";
import { QUESTIONS, TEST } from "@/content/test";
import { useExamMode } from "@/guard/examMode";
import { ExamModeSwitch } from "@/guard/ExamModeSwitch";
import { useRoll } from "@/student/student";
import { signOut, startTest } from "@/test/store";
import { ThemeButton } from "@/theme/ThemeButton";

export function StartScreen() {
  const roll = useRoll();
  const examMode = useExamMode();
  return (
    <main className="flex h-screen items-center justify-center p-6">
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <ExamModeSwitch />
        <ThemeButton />
      </div>
      <div className="w-full max-w-md space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{TEST.title}</h1>
          <p className="text-sm text-muted-foreground">
            {QUESTIONS.length} questions, {TEST.minutes} minutes. Signed in as {roll}.
          </p>
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          <li>This is an open-book test. You can search the notes beside your code.</li>
          <li>Run tries the test cases you can see. Check also tries the hidden ones.</li>
          <li>Stay in this window. Switching tabs, windows or apps is recorded.</li>
          {examMode && <li>The screen locks when you start, until you submit or time runs out.</li>}
          <li>Copy and paste are off.</li>
          <li>Your times are recorded, including when you are idle.</li>
          <li>Your code saves as you type.</li>
          <li>The timer keeps going if you close the app. At zero, your test is submitted.</li>
        </ul>
        <div className="flex gap-2">
          <Button size="lg" onClick={startTest}>
            Start test
          </Button>
          <Button size="lg" variant="ghost" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </div>
    </main>
  );
}
