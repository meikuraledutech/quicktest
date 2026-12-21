// Watches the test window: blocks copy and paste, and records each time the student leaves.

import { useEffect } from "react";
import { closeWarning, comeBack, leave, recordBlocked } from "@/test/store";

export function useGuard(active: boolean) {
  useEffect(() => {
    if (!active) {
      // Switched off while away, or with a warning open.
      comeBack();
      closeWarning();
      return;
    }
    const block = (e: Event, type: "copy" | "paste") => {
      e.preventDefault();
      e.stopPropagation();
      if (!(e instanceof KeyboardEvent && e.repeat)) recordBlocked(type); // once per press, not while held
    };
    const onClipboard = (e: Event) => block(e, e.type === "copy" || e.type === "cut" ? "copy" : "paste");
    // Stops the keys before the editor sees them. The clipboard events below catch the rest,
    // such as the Edit menu.
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "c" || key === "x") block(e, "copy");
      else if (key === "v") block(e, "paste");
    };
    const onMenu = (e: Event) => e.preventDefault();
    const onReturn = () => {
      if (document.visibilityState === "visible" && document.hasFocus()) comeBack();
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? leave("tab") : onReturn());

    const onBlur = () => leave("window");

    onReturn(); // the app was closed or reloaded during the test
    const clipboard = ["copy", "cut", "paste", "drop"];
    clipboard.forEach((type) => window.addEventListener(type, onClipboard, true));
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("contextmenu", onMenu, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clipboard.forEach((type) => window.removeEventListener(type, onClipboard, true));
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("contextmenu", onMenu, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active]);
}
