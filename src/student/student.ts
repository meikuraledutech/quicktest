// Who is signed in on this computer. Checked in the app for now: the password is the roll number.

import { createStore, useSelector } from "@tanstack/react-store";

/** Starts the names of the saved student and attempts. Change the number to give everyone a fresh attempt:
 *  what was saved under the old one stays on the computer, but is never opened or sent again. */
export const SAVES = "quicktest.round2";
const KEY = `${SAVES}.student`;
const NAME_KEY = `${SAVES}.studentName`;

export const student = createStore<{ roll: string | null; name: string }>({
  roll: localStorage.getItem(KEY),
  name: localStorage.getItem(NAME_KEY) ?? "", // empty if they signed in before names were asked for
});
export const useRoll = () => useSelector(student, (s) => s.roll);
/** For showing who is signed in: "PRIYA S (22CS045)". */
export const useStudentLabel = () => useSelector(student, ({ roll, name }) => (name ? `${name} (${roll})` : roll));

/** The way a roll number is stored: "22cs045 " and "22CS045" are the same student. */
export const cleanRoll = (text: string) => text.trim().toUpperCase();

/** The way a name is stored: in capitals, with single spaces. */
export const cleanName = (text: string) => text.trim().replace(/\s+/g, " ").toUpperCase();

/** Returns what's wrong, or null when the sign-in is right. */
export function signInProblem(name: string, roll: string, password: string): string | null {
  if (!/^(?=.{2,60}$)\p{L}[\p{L}\p{M} .'’-]*$/u.test(cleanName(name))) return "Enter your full name, using only letters.";
  if (!/^[A-Z0-9][A-Z0-9/-]{2,19}$/.test(cleanRoll(roll))) return "Enter your college roll number, using only letters and numbers.";
  if (cleanRoll(password) !== cleanRoll(roll)) return "That password is wrong. Your password is your roll number.";
  return null;
}

export function setStudent(roll: string | null, name = "") {
  if (roll) localStorage.setItem(KEY, roll);
  else localStorage.removeItem(KEY);
  if (name) localStorage.setItem(NAME_KEY, name);
  else localStorage.removeItem(NAME_KEY);
  student.setState(() => ({ roll, name }));
}
