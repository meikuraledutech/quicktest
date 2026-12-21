import { WarningIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { closeWarning, useTest } from "@/test/store";
import type { LeaveType } from "./warningTypes";

const LEFT: Record<LeaveType, string> = {
  tab: "You switched tab or hid the window",
  window: "You switched to another window or app",
  closed: "You closed or reloaded the test",
};

const times = (n: number) => (n === 1 ? "1 time" : `${n} times`);

const NOTICE_MS = 3000;

/** Also covers the question while the student is in another window. */
function LeftWarning() {
  const open = useTest((s) => s.openWarning);
  const count = useTest((s) => (s.openWarning ? s.warnings[s.openWarning] : 0));
  // Kept while the dialog fades out.
  const [shown, setShown] = useState({ type: open, count });
  if (open && (open !== shown.type || count !== shown.count)) setShown({ type: open, count });
  return (
    <AlertDialog open={open !== null}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{shown.type && LEFT[shown.type]}</AlertDialogTitle>
          <AlertDialogDescription>
            This has happened {times(shown.count)} and is recorded. Stay in this window until you submit. The timer keeps going.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={closeWarning}>Return to test</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function BlockedNotice() {
  const copy = useTest((s) => s.warnings.copy);
  const paste = useTest((s) => s.warnings.paste);
  const [seen, setSeen] = useState({ copy, paste });
  useEffect(() => {
    const timer = setTimeout(() => setSeen({ copy, paste }), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [copy, paste]);
  const messages = [
    copy > seen.copy && `Copying is off during the test. Recorded ${times(copy)}.`,
    paste > seen.paste && `Pasting is off during the test. Recorded ${times(paste)}.`,
  ].filter((m) => m !== false);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-14 z-40 flex flex-col items-center gap-2">
      {messages.map((message) => (
        <p key={message} className="flex items-center gap-2 border bg-popover px-4 py-2.5 text-sm shadow-md">
          <WarningIcon className="size-4 text-destructive" /> {message}
        </p>
      ))}
    </div>
  );
}

export function Warnings() {
  return (
    <>
      <BlockedNotice />
      <LeftWarning />
    </>
  );
}
