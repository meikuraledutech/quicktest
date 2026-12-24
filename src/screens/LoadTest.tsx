import { useLayoutEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { loadTest, useLoadedTest } from "@/content/test";
import type { Test } from "@/content/types";
import { VERSION } from "@/version";
import { signOut, restoreQuestions } from "@/test/store";

/** Gets the latest test, then shows `children` with it. Needs internet, and an app that isn't too old. */
export function LoadTest({ children }: { children: (test: Test) => ReactNode }) {
  const { test, loading, problem, needs } = useLoadedTest();
  // Layout effect: starts before the first paint, so an old problem or button doesn't flash.
  useLayoutEffect(() => void loadTest(), []);
  if (loading) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Getting the test…
      </p>
    );
  }
  if (test) return children(test);
  if (needs) {
    return (
      <div role="alert" className="space-y-1 border border-destructive p-4 text-sm">
        <p className="font-semibold">This app is too old for the test</p>
        <p>
          You have version {VERSION}, and the test needs {needs} or later. Ask your teacher to install the new version.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3 text-sm">
      <p role="alert">Couldn't get the test. Check your internet connection, then try again.</p>
      {problem && <p className="text-xs text-muted-foreground">{problem}</p>}
      <Button onClick={() => void loadTest()}>Try again</Button>
    </div>
  );
}

/** A test saved before tests kept their own questions, or one whose copy was lost. */
export function MissingQuestionsScreen() {
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-4 p-6 text-sm">
      <p>Your code is saved, but this test's questions aren't on this computer.</p>
      <LoadTest>{(test) => <Button onClick={() => restoreQuestions(test)}>Continue</Button>}</LoadTest>
      <Button variant="ghost" onClick={signOut}>
        Sign out
      </Button>
    </main>
  );
}
