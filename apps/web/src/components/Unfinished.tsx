const PITCH = 12;
const LOOPS = 6;
const MIDDLE = 9;
const RADIUS = 6;
const STEPS = 14;

/** A row of loops that goes slack in the last one and a half and runs out into a loose end. */
function row() {
  const points: string[] = [];
  for (let i = 0; i <= LOOPS * STEPS; i++) {
    const turn = i / STEPS;
    const size = RADIUS * Math.min(1, (LOOPS - turn) / 1.5);
    const angle = turn * Math.PI * 2;
    points.push(`${(8 + turn * PITCH - size * Math.sin(angle)).toFixed(1)} ${(MIDDLE + size * Math.cos(angle)).toFixed(1)}`);
  }
  return `M${points.join('L')}c9 0 12 6 24 1`;
}
const ROW = row();

/** Says that Vein is still being made, beside the name. */
export const Unfinished = () => (
  <span className="unfinished">
    <svg viewBox="0 0 110 18" width="110" height="18" fill="none" aria-hidden="true">
      <path d={ROW} pathLength="1" stroke="#df1f3a" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="104" cy="10" r="2.6" fill="#fff" />
    </svg>
    Work in progress
  </span>
);
