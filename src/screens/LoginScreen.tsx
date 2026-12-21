import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TEST } from "@/content/test";
import { ExamModeSwitch } from "@/guard/ExamModeSwitch";
import { signInProblem } from "@/student/student";
import { signIn } from "@/test/store";
import { ThemeButton } from "@/theme/ThemeButton";

export function LoginScreen() {
  const [roll, setRoll] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = signInProblem(roll, password);
    setProblem(found);
    if (!found) signIn(roll);
  }

  return (
    <main className="flex h-screen items-center justify-center p-6">
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <ExamModeSwitch />
        <ThemeButton />
      </div>
      <form onSubmit={submit} className="w-full max-w-xs space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{TEST.title}</h1>
          <p className="text-sm text-muted-foreground">Sign in with your college roll number.</p>
        </div>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Roll number</span>
          <Input autoFocus required autoComplete="off" autoCapitalize="characters" spellCheck={false} value={roll} onChange={(e) => setRoll(e.target.value)} />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Password</span>
          <Input type="password" required autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full">
          Sign in
        </Button>
      </form>
    </main>
  );
}
