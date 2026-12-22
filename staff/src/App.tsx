import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signedIn, signIn, signOut } from "./backend";
import { Progress } from "./Progress";

export const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function App() {
  /** null: not known yet. */
  const [inside, setInside] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    signedIn().then(setInside, (e) => {
      setProblem(message(e));
      setInside(false);
    });
  }, []);

  async function leave() {
    await signOut().catch(() => {});
    setInside(false);
  }

  if (inside === null) return <p role="status" className="p-6 text-sm text-muted-foreground">Loading…</p>;
  if (inside) return <Progress onSignOut={() => void leave()} />;
  return <SignIn problem={problem} setProblem={setProblem} onDone={() => setInside(true)} />;
}

function SignIn({ problem, setProblem, onDone }: { problem: string | null; setProblem: (p: string | null) => void; onDone: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await signIn(username, password);
      onDone();
    } catch (e) {
      setProblem(message(e));
      setBusy(false);
    }
  }

  return (
    <main className="flex h-screen items-center justify-center p-6">
      <form onSubmit={(e) => void submit(e)} className="w-full max-w-xs space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Live progress</h1>
          <p className="text-sm text-muted-foreground">For staff only.</p>
        </div>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Username or email</span>
          <Input required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Password</span>
          <Input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
