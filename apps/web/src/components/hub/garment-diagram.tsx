import { categoryGroup, type Category, type GarmentDim } from '@sukatshare/shared';

type Line = readonly [x1: number, y1: number, x2: number, y2: number];

const TOP_OUTLINE =
  'M70 30 L100 38 L130 30 L170 55 L155 85 L140 78 L140 180 L60 180 L60 78 L45 85 L30 55 Z';
const PANTS_OUTLINE = 'M60 20 L140 20 L150 185 L108 185 L100 80 L92 185 L50 185 Z';
const SKIRT_OUTLINE = 'M65 20 L135 20 L160 180 L40 180 Z';

const LINES: Record<'top' | 'pants' | 'skirt', Partial<Record<GarmentDim, Line>>> = {
  top: {
    chest_flat: [60, 88, 140, 88],
    shoulder: [70, 30, 130, 30],
    sleeve: [130, 30, 162, 72],
    body_length: [100, 38, 100, 180],
  },
  pants: {
    waist_flat: [60, 26, 140, 26],
    hip_flat: [55, 60, 145, 60],
    inseam: [100, 80, 104, 185],
  },
  skirt: {
    waist_flat: [65, 26, 135, 26],
    hip_flat: [55, 70, 145, 70],
    length: [100, 20, 100, 180],
  },
};

function shapeFor(category: Category): 'top' | 'pants' | 'skirt' {
  if (category === 'skirt') return 'skirt';
  return categoryGroup(category) === 'bottom' ? 'pants' : 'top';
}

/** Inline diagram of a flat garment with the measurement line highlighted. */
export function GarmentDiagram({
  category,
  dim,
  label,
}: {
  category: Category;
  dim: GarmentDim;
  label: string;
}) {
  const shape = shapeFor(category);
  const outline = shape === 'top' ? TOP_OUTLINE : shape === 'pants' ? PANTS_OUTLINE : SKIRT_OUTLINE;
  const line = LINES[shape][dim];
  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
      className="h-32 w-32 shrink-0 rounded-lg bg-surface-muted"
    >
      <path d={outline} fill="#ffffff" stroke="#475569" strokeWidth="3" strokeLinejoin="round" />
      {line ? (
        <g stroke="#0f766e" strokeWidth="5" strokeLinecap="round">
          <line x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} />
          <circle cx={line[0]} cy={line[1]} r="5" fill="#0f766e" />
          <circle cx={line[2]} cy={line[3]} r="5" fill="#0f766e" />
        </g>
      ) : null}
    </svg>
  );
}
