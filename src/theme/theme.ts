// Light or dark: the saved choice, or the system's setting until one is made.
// The `dark` class on <html> switches the colours in index.css.

import { createStore, useSelector } from "@tanstack/react-store";

type Theme = "light" | "dark";
const KEY = "quicktest.theme";

const saved = localStorage.getItem(KEY);
const initial: Theme =
  saved === "light" || saved === "dark" ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

function apply(name: Theme) {
  document.documentElement.classList.toggle("dark", name === "dark");
  document.documentElement.style.colorScheme = name;
}

const theme = createStore<Theme>(initial);
export const useTheme = () => useSelector(theme, (t) => t);
apply(initial);

export function toggleTheme() {
  const next = theme.state === "dark" ? "light" : "dark";
  theme.setState(() => next);
  apply(next);
  localStorage.setItem(KEY, next);
}
