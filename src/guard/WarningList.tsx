import { WARNING_LABELS, WARNING_TYPES, type WarningCounts } from "./warningTypes";

/** How many warnings of each type. */
export function WarningList({ counts }: { counts: WarningCounts }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
      {WARNING_TYPES.map((type) => (
        <div key={type} className={`contents ${counts[type] === 0 ? "text-muted-foreground" : ""}`}>
          <dt>{WARNING_LABELS[type]}</dt>
          <dd className="text-right tabular-nums">{counts[type]}</dd>
        </div>
      ))}
    </dl>
  );
}
