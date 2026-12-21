export type WarningType = "tab" | "window" | "closed" | "copy" | "paste";
/** Warnings for leaving the test, as opposed to blocked keys. */
export type LeaveType = "tab" | "window" | "closed";

export type WarningCounts = Record<WarningType, number>;

export const NO_WARNINGS: WarningCounts = { tab: 0, window: 0, closed: 0, copy: 0, paste: 0 };

export const WARNING_LABELS: Record<WarningType, string> = {
  tab: "Switched tab or hid the window",
  window: "Switched to another window or app",
  closed: "Closed or reloaded the test",
  copy: "Tried to copy or cut",
  paste: "Tried to paste or drop",
};

export const WARNING_TYPES = Object.keys(WARNING_LABELS) as WarningType[];

export const totalWarnings = (counts: WarningCounts) => WARNING_TYPES.reduce((sum, type) => sum + counts[type], 0);
