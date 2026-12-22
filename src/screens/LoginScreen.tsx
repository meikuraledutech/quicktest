import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExamModeSwitch } from "@/guard/ExamModeSwitch";
import { signInProblem } from "@/student/student";
import { signIn } from "@/test/store";
import { ThemeButton } from "@/theme/ThemeButton";

export function LoginScreen() {
  const [name, setName] = useState("");
  const [roll, setRoll] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = signInProblem(name, roll, password);
    setProblem(found);
    if (!found) signIn(roll, name);
  }

  return (
    <main className="flex h-screen items-center justify-center p-6">
      <div className="absolute top-3 right-3 flex items-center gap-2">
        <ExamModeSwitch />
        <ThemeButton />
      </div>
      <form onSubmit={submit} className="w-full max-w-xs space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Quick Test</h1>
          <p className="text-sm text-muted-foreground">Sign in with your name and college roll number.</p>
        </div>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Name</span>
          {/* Only looks like capitals while typing: changing the text itself would move the cursor. */}
          <Input autoFocus required maxLength={60} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="uppercase" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Roll number</span>
          <Input required autoComplete="off" autoCapitalize="characters" spellCheck={false} value={roll} onChange={(e) => setRoll(e.target.value)} />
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
