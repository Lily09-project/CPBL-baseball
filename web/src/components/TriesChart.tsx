import "./TriesChart.css";

export type TryResult = "hit" | "miss";
const SIZE = 64, GAP = 12;

/** One square per attempt. No name in it, so the saved picture gives nothing away. */
export function TriesChart({ results, total }: { results: readonly TryResult[]; total: number }) {
  return (
    <svg className="tries" data-share viewBox={`0 0 ${total * (SIZE + GAP) - GAP} ${SIZE}`} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const x = i * (SIZE + GAP), state = results[i];
        return (
          <g key={i} data-state={state}>
            <rect x={x + 1} y={1} width={SIZE - 2} height={SIZE - 2} />
            {state && <path d={state === "hit" ? `M${x + 18} 33l10 10 19-21` : `M${x + 21} 21l22 22m0-22l-22 22`} />}
          </g>
        );
      })}
    </svg>
  );
}
