import { GlobeSimpleIcon, GlobeSimpleXIcon, NetworkIcon, NetworkSlashIcon, WarningIcon, WifiHighIcon, WifiSlashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ExamModeSwitch } from "@/guard/ExamModeSwitch";
import { WarningList } from "@/guard/WarningList";
import { totalWarnings } from "@/guard/warningTypes";
import { useStudentLabel } from "@/student/student";
import { useConnectionKind, useOnline } from "@/test/network";
import { submitTest, useQuestions, useTest } from "@/test/store";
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
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const two = (n: number) => String(n).padStart(2, "0");
  const text = h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
  return <span className={`tabular-nums ${seconds < 300 ? "font-semibold text-destructive" : ""}`}>{text} left</span>;
}

const CONNECTIONS = {
  ethernet: { name: "Ethernet", On: NetworkIcon, Off: NetworkSlashIcon },
  wifi: { name: "Wi-Fi", On: WifiHighIcon, Off: WifiSlashIcon },
  unknown: { name: "Internet", On: GlobeSimpleIcon, Off: GlobeSimpleXIcon },
};

/** Green or red. The icon also changes, for students who can't tell those apart. */
function NetworkStatus() {
  const online = useOnline();
  const { name, On, Off } = CONNECTIONS[useConnectionKind() ?? "unknown"];
  const Icon = online ? On : Off;
  const label = online ? `${name}: connected` : `${name}: no internet. Keep working, your work is saved`;
  return (
    <span role="status" title={label} className={`shrink-0 ${online ? "text-primary dark:text-sidebar-primary" : "text-destructive"}`}>
      <Icon weight="bold" className="size-5" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function TopBar() {
  const questions = useQuestions();
  const solved = useTest((s) => s.questions.filter((q) => s.status[q.id] === "solved").length);
  const warnings = useTest((s) => s.warnings);
  const warningCount = totalWarnings(warnings);
  const student = useStudentLabel();
  const title = useTest((s) => s.title);
  const left = questions.length - solved;
  return (
    <header className="flex h-12 shrink-0 items-center gap-6 border-b px-4 text-sm">
      <h1 className="font-semibold">{title}</h1>
      <span className="text-muted-foreground">
        {solved} of {questions.length} done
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
        <span className="max-w-80 truncate text-muted-foreground" title={student ?? undefined}>{student}</span>
        <NetworkStatus />
        <TimeLeft />
        <ExamModeSwitch />
        <ThemeButton />
        <AlertDialog>
          <AlertDialogTrigger render={<Button>Submit test</Button>} />
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Submit your test?</AlertDialogTitle>
              <AlertDialogDescription>
                {left > 0 && `${left} of ${questions.length} questions haven't passed Check yet. `}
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
