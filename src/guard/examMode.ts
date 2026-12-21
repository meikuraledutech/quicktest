// Exam mode locks the screen and records warnings. The built app always has it on. In
// development there is a switch, off at first, so right-click, copy and devtools work.

import { createStore, useSelector } from "@tanstack/react-store";

const KEY = "quicktest.examMode";

export const examMode = createStore<boolean>(!import.meta.env.DEV || localStorage.getItem(KEY) === "on");
export const useExamMode = () => useSelector(examMode, (on) => on);

export function setExamMode(on: boolean) {
  if (!import.meta.env.DEV) return;
  localStorage.setItem(KEY, on ? "on" : "off");
  examMode.setState(() => on);
}
