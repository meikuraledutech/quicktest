import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState, type CSSProperties } from "react";
import { findQuestion, test } from "@/test/store";

const SHOWN_MS = 2400;
const PIECES = 70;
const COLORS = ["#22c55e", "#facc15", "#38bdf8", "#f472b6", "#a78bfa", "#fb923c"];

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Each piece flies up and outwards, then falls. The movement itself is in index.css. */
const makePieces = () =>
  Array.from({ length: PIECES }, (_, i) => ({
    "--x": `${between(-42, 42)}vw`,
    "--up": `${between(-38, -8)}vh`,
    "--down": `${between(25, 65)}vh`,
    "--turn": `${between(-900, 900)}deg`,
    width: between(6, 10),
    height: between(8, 16),
    background: COLORS[i % COLORS.length],
    animationDuration: `${between(1500, 2200)}ms`,
  }) as CSSProperties);

/** Confetti when a question becomes solved. Clicks and typing go through it. */
export function Celebration() {
  const [solved, setSolved] = useState<{ title: string; pieces: CSSProperties[] } | null>(null);

  useEffect(() => {
    let before = test.state.status;
    const { unsubscribe } = test.subscribe(({ status }) => {
      if (status === before) return;
      const id = Object.keys(status).find((key) => status[key] === "solved" && before[key] !== "solved");
      before = status;
      if (id) setSolved({ title: findQuestion(id).title, pieces: makePieces() });
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!solved) return;
    const timer = setTimeout(() => setSolved(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [solved]);

  return (
    <div role="status" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {solved && (
        <>
          <div aria-hidden className="absolute top-1/2 left-1/2">
            {solved.pieces.map((style, i) => (
              <span key={`${solved.title} ${i}`} className="confetti" style={style} />
            ))}
          </div>
          <div className="absolute inset-x-0 top-1/3 flex justify-center px-4">
            <p
              key={solved.title}
              className="solved-card flex items-center gap-3 border bg-popover px-5 py-3 text-lg font-semibold text-popover-foreground shadow-lg"
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} className="size-8 shrink-0 text-primary dark:text-sidebar-primary" />
              {solved.title} solved!
            </p>
          </div>
        </>
      )}
    </div>
  );
}
