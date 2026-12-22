// Whether the internet works. The browser notices a lost connection at once, but not Wi-Fi without
// internet: that shows when a progress report doesn't get through (report.ts).

import { invoke, isTauri } from "@tauri-apps/api/core";
import { createStore, useSelector } from "@tanstack/react-store";
import { useEffect, useState } from "react";

export const network = createStore<boolean>(globalThis.navigator?.onLine !== false);
export const useOnline = () => useSelector(network, (online) => online);

export function setOnline(online: boolean) {
  if (network.state !== online) network.setState(() => online);
}

/** Starts listening to the browser. Returns a function that stops it. */
export function watchNetwork(): () => void {
  const on = () => setOnline(true);
  const off = () => setOnline(false);
  window.addEventListener("online", on);
  window.addEventListener("offline", off);
  return () => {
    window.removeEventListener("online", on);
    window.removeEventListener("offline", off);
  };
}

/** Someone may plug in a cable or change to Wi-Fi during the test. */
const LOOK_EVERY_MS = 10_000;

/** What the computer connects with. While offline, what it used last. Null if unknown, as in a browser. */
export function useConnectionKind(): "ethernet" | "wifi" | null {
  const online = useOnline();
  const [kind, setKind] = useState<"ethernet" | "wifi" | null>(null);
  useEffect(() => {
    if (!isTauri()) return;
    const look = () =>
      invoke<typeof kind>("connection_kind").then(
        (now) => now && setKind(now),
        (e) => console.warn("Couldn't tell the connection.", e),
      );
    void look();
    const timer = setInterval(() => void look(), LOOK_EVERY_MS);
    return () => clearInterval(timer);
  }, [online]);
  return kind;
}
