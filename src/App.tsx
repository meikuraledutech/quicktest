import { useEffect } from "react";
import { loadNotes } from "@/content/notes";
import { useLockdown } from "@/guard/useLockdown";
import { GradingScreen, ResultScreen } from "@/screens/ResultScreen";
import { MissingQuestionsScreen } from "@/screens/LoadTest";
import { LoginScreen } from "@/screens/LoginScreen";
import { StartScreen } from "@/screens/StartScreen";
import { useRoll } from "@/student/student";
import { watchNetwork } from "@/test/network";
import { startReporting } from "@/test/report";
import { test, useTest } from "@/test/store";
import { Workspace } from "@/workspace/Workspace";

function Screen() {
  const phase = useTest((s) => s.phase);
  const hasQuestions = useTest((s) => s.questions.length > 0);
  const roll = useRoll();
  if (!roll) return <LoginScreen />;
  if (phase !== "start" && !hasQuestions) return <MissingQuestionsScreen />;
  if (phase === "running") return <Workspace />;
  if (phase === "grading") return <GradingScreen />;
  if (phase === "done") return <ResultScreen />;
  return <StartScreen />;
}

const notTesting = () => test.state.phase !== "running";

/** Gets the latest notes when the app opens, when a student signs in and after a test, but never during one. */
function useLatestNotes() {
  const roll = useRoll();
  const idle = useTest((s) => s.phase !== "running");
  useEffect(() => {
    if (idle) void loadNotes(notTesting);
  }, [roll, idle]);
}

export default function App() {
  useLatestNotes();
  useEffect(watchNetwork, []);
  useEffect(startReporting, []);
  const lockProblem = useLockdown();
  return (
    <>
      <Screen />
      {lockProblem && (
        <p role="alert" className="fixed inset-x-0 bottom-0 z-50 bg-destructive px-4 py-2 text-center text-sm text-white">
          The screen isn't locked. Trying again. ({lockProblem})
        </p>
      )}
    </>
  );
}
