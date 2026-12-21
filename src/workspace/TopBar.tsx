import { WarningIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { QUESTIONS, TEST } from "@/content/test";
import { ExamModeSwitch } from "@/guard/ExamModeSwitch";
import { WarningList } from "@/guard/WarningList";
import { totalWarnings } from "@/guard/warningTypes";
import { useRoll } from "@/student/student";
import { submitTest, useTest } from "@/test/store";
import { ThemeButton } from "@/theme/ThemeButton";

function TimeLeft() {
  const endsAt = useTest((s) => s.endsAt);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= endsAt) submitTest("timeUp");
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return <span className={`tabular-nums ${seconds < 300 ? "font-semibold text-destructive" : ""}`}>{text} left</span>;
}

export function TopBar() {
  const solved = useTest((s) => QUESTIONS.filter((q) => s.status[q.id] === "solved").length);
  const warnings = useTest((s) => s.warnings);
  const warningCount = totalWarnings(warnings);
  const roll = useRoll();
  const left = QUESTIONS.length - solved;
  return (
    <header className="flex h-12 shrink-0 items-center gap-6 border-b px-4 text-sm">
      <h1 className="font-semibold">{TEST.title}</h1>
      <span className="text-muted-foreground">
        {solved} of {QUESTIONS.length} done
      </span>
      <div className="ml-auto flex items-center gap-3">
        {warningCount > 0 && (
          <Popover>
            <PopoverTrigger render={<Button variant="ghost" className="text-sm text-destructive hover:text-destructive" />}>
              <WarningIcon /> Warnings: {warningCount}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <WarningList counts={warnings} />
            </PopoverContent>
          </Popover>
        )}
        <span className="text-muted-foreground">{roll}</span>
        <TimeLeft />
        <ExamModeSwitch />
        <ThemeButton />
        <AlertDialog>
          <AlertDialogTrigger render={<Button>Submit test</Button>} />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Submit your test?</AlertDialogTitle>
              <AlertDialogDescription>
                {left > 0 && `${left} of ${QUESTIONS.length} questions haven't passed Check yet. `}
                You can't change your code after this.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep working</AlertDialogCancel>
              <AlertDialogAction onClick={() => submitTest("submitted")}>Submit test</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </header>
  );
}
