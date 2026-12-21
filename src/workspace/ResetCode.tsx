import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Question } from "@/content/types";
import { codeFor, resetCode, useTest } from "@/test/store";

/** Puts back the code the question came with. */
export function ResetCode({ question }: { question: Question }) {
  const changed = useTest((s) => codeFor(s, question) !== question.starter);
  const busy = useTest((s) => s.busy !== null);
  const [open, setOpen] = useState(false);
  const reset = () => {
    resetCode(question.id);
    setOpen(false); // the action button doesn't close the dialog itself
  };
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="ghost" size="sm" disabled={!changed || busy} />}>
        <ArrowCounterClockwiseIcon /> Reset
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset your code?</AlertDialogTitle>
          <AlertDialogDescription>
            This replaces your code for "{question.title}" with the original template. Your other questions don't change.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my code</AlertDialogCancel>
          <AlertDialogAction onClick={reset}>Reset code</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
