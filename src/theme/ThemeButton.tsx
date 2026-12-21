import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { toggleTheme, useTheme } from "./theme";

export function ThemeButton() {
  const theme = useTheme();
  const label = theme === "dark" ? "Use light colours" : "Use dark colours";
  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={label} title={label}>
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
