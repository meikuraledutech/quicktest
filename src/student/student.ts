// Who is signed in on this computer. Checked in the app for now: the password is the roll number.

import { createStore, useSelector } from "@tanstack/react-store";

const KEY = "quicktest.student";

export const student = createStore<{ roll: string | null }>({ roll: localStorage.getItem(KEY) });
export const useRoll = () => useSelector(student, (s) => s.roll);

/** The way a roll number is stored: "22cs045 " and "22CS045" are the same student. */
export const cleanRoll = (text: string) => text.trim().toUpperCase();

/** Returns what's wrong, or null when the sign-in is right. */
export function signInProblem(roll: string, password: string): string | null {
  if (!/^[A-Z0-9][A-Z0-9/-]{2,19}$/.test(cleanRoll(roll))) return "Enter your college roll number, using only letters and numbers.";
  if (cleanRoll(password) !== cleanRoll(roll)) return "That password is wrong. Your password is your roll number.";
  return null;
}

export function setStudent(roll: string | null) {
  if (roll) localStorage.setItem(KEY, roll);
  else localStorage.removeItem(KEY);
  student.setState(() => ({ roll }));
}
