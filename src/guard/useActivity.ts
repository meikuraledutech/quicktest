// Notices when the student does something, so long gaps can be recorded as idle.

import { useEffect } from "react";
import { noteActivity } from "@/test/store";

const SIGNS = ["keydown", "pointerdown", "pointermove", "wheel"];

export function useActivity() {
  useEffect(() => {
    SIGNS.forEach((type) => window.addEventListener(type, noteActivity, { capture: true, passive: true }));
    return () => SIGNS.forEach((type) => window.removeEventListener(type, noteActivity, true));
  }, []);
}
