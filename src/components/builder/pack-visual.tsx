/**
 * S × P grid of cells (SPEC §10.2): one column per series group. The box has a fixed height and the
 * drawing scales inside it, so changing the configuration never moves the page.
 */
export function PackVisual({
  series,
  parallel,
  prismatic,
  chemistry,
}: {
  series: number;
  parallel: number;
  prismatic: boolean;
  chemistry: "NMC" | "LFP";
}) {
  const fill = chemistry === "LFP" ? "var(--primary-600)" : "var(--primary-500)";
  const cells = [];
  for (let x = 0; x < series; x++)
    for (let y = 0; y < parallel; y++)
      cells.push(
        prismatic ? (
          <rect key={`${x}-${y}`} x={x * 10 + 1.5} y={y * 24 + 1.5} width={7} height={21} rx={1} />
        ) : (
          <circle key={`${x}-${y}`} cx={x * 10 + 5} cy={y * 10 + 5} r={4} />
        ),
      );
  return (
    <div className="h-44 rounded-md bg-primary-100 p-3" data-testid="pack-visual">
      <svg
        viewBox={`0 0 ${series * 10} ${parallel * (prismatic ? 24 : 10)}`}
        className="h-[calc(100%-0.75rem)] w-full"
        role="img"
        aria-label={`${series} cells in series by ${parallel} in parallel, ${series * parallel} cells`}
      >
        <g fill={fill}>{cells}</g>
      </svg>
      {/* Restarts the "charging" sweep whenever the layout changes. */}
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white" aria-hidden>
        <div
          key={`${series}-${parallel}-${prismatic}`}
          className="h-full w-full origin-left bg-primary-500 motion-safe:animate-charge"
        />
      </div>
    </div>
  );
}
