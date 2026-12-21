import { LockSimpleIcon, LockSimpleOpenIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { setExamMode, useExamMode } from "./examMode";

/** Development only: the built app is always in exam mode. */
export function ExamModeSwitch() {
  const on = useExamMode();
  if (!import.meta.env.DEV) return null;
  return (
    <Button
      variant={on ? "destructive" : "outline"}
      size="sm"
      role="switch"
      aria-checked={on}
      onClick={() => setExamMode(!on)}
      title="Development only. While locked, ⌘⌥⇧U or Ctrl+Alt+Shift+U also turns it off."
    >
      {on ? <LockSimpleIcon /> : <LockSimpleOpenIcon />} Exam mode {on ? "on" : "off"}
    </Button>
  );
}
