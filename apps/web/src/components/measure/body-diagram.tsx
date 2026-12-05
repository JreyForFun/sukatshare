import type { BodyDim } from '@sukatshare/shared';

type Mark =
  | { kind: 'line'; d: readonly [number, number, number, number] }
  | { kind: 'loop'; y: number; rx: number };

/** Where each measurement goes on a simple front-facing figure (viewBox 0 0 120 200). */
const MARKS: Record<BodyDim, Mark> = {
  height: { kind: 'line', d: [104, 6, 104, 194] },
  chest: { kind: 'loop', y: 58, rx: 22 },
  waist: { kind: 'loop', y: 82, rx: 18 },
  hip: { kind: 'loop', y: 100, rx: 23 },
  shoulder: { kind: 'line', d: [36, 44, 84, 44] },
  arm: { kind: 'line', d: [84, 44, 96, 104] },
  inseam: { kind: 'line', d: [66, 114, 70, 192] },
};

const FIGURE =
  'M60 6 a12 12 0 1 1 0.1 0 Z M44 32 h32 l12 12 l10 58 h-8 l-10 -48 v58 l6 82 h-12 l-6 -76 l-4 0 l-6 76 h-12 l6 -82 v-58 l-10 48 h-8 l10 -58 Z';

export function BodyDiagram({ dim, label }: { dim: BodyDim; label: string }) {
  const mark = MARKS[dim];
  return (
    <svg viewBox="0 0 120 200" role="img" aria-label={label} className="h-28 w-20 shrink-0">
      <path d={FIGURE} fill="#f1f5f9" stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
      <g stroke="#0f766e" strokeWidth="4" strokeLinecap="round" fill="none">
        {mark.kind === 'line' ? (
          <line x1={mark.d[0]} y1={mark.d[1]} x2={mark.d[2]} y2={mark.d[3]} />
        ) : (
          <ellipse cx="60" cy={mark.y} rx={mark.rx} ry="4" />
        )}
      </g>
    </svg>
  );
}
