import { useLockdown } from "@/guard/useLockdown";
import { GradingScreen, ResultScreen } from "@/screens/ResultScreen";
import { LoginScreen } from "@/screens/LoginScreen";
import { StartScreen } from "@/screens/StartScreen";
import { useRoll } from "@/student/student";
import { useTest } from "@/test/store";
import { Workspace } from "@/workspace/Workspace";

function Screen() {
  const phase = useTest((s) => s.phase);
  const roll = useRoll();
  if (!roll) return <LoginScreen />;
  if (phase === "running") return <Workspace />;
  if (phase === "grading") return <GradingScreen />;
  if (phase === "done") return <ResultScreen />;
  return <StartScreen />;
}

export default function App() {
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
