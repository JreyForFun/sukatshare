/**
 * Deterministic, fictional demo data for `npm run db:seed`. Pure (no I/O) so it is tested.
 * Garment sizes follow common Philippine school-uniform and RTW size charts (flat, in cm).
 */
import type {
  Audience,
  BodyMeasurements,
  Category,
  Condition,
  GarmentDims,
  HubKind,
  Sleeve,
  Style,
} from '@sukatshare/shared';

export interface DemoHub {
  readonly name: string;
  readonly kind: HubKind;
  readonly address: string;
  readonly city: string;
  readonly hours: string;
}

/** Fictional hubs, clearly labelled so dashboards show the "demo data" badge. */
export const DEMO_HUBS: readonly DemoHub[] = [
  {
    name: 'Bagong Pag-asa High School (demo)',
    kind: 'school',
    address: '12 Rizal St, Brgy. Uno',
    city: 'Naga City',
    hours: 'Mon–Fri, 8 am–4 pm',
  },
  {
    name: 'Kalinga Community Center (demo)',
    kind: 'community_center',
    address: '45 Mabini Ave',
    city: 'Quezon City',
    hours: 'Tue–Sat, 9 am–5 pm',
  },
  {
    name: 'Barangay Masagana Hall (demo)',
    kind: 'barangay',
    address: 'Purok 3, Brgy. Masagana',
    city: 'Iloilo City',
    hours: 'Mon–Sat, 8 am–12 pm',
  },
];

export interface DemoItem {
  readonly hubIndex: number;
  readonly category: Category;
  readonly audience: Audience;
  readonly style: Style;
  readonly sizeLabel: string;
  readonly sleeve: Sleeve;
  readonly condition: Condition;
  readonly measurements: GarmentDims;
  readonly schoolName: string | null;
}

/** Small seeded PRNG (mulberry32) so every seed run produces the same catalogue. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rand: () => number, xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
/** ±spread cm of tailoring variation, rounded to 0.5 cm like a tape reading. */
const jitter = (rand: () => number, base: number, spread = 1) =>
  Math.round((base + (rand() * 2 - 1) * spread) * 2) / 2;

type TopSize = readonly [
  label: string,
  chest: number,
  shoulder: number,
  length: number,
  shortSleeve: number,
  longSleeve: number,
];
type BottomSize = readonly [label: string, waist: number, hip: number, third: number];

const KID_TOPS: readonly TopSize[] = [
  ['8', 36, 31, 50, 13, 44],
  ['10', 38, 33, 54, 14, 47],
  ['12', 41, 35, 58, 15, 50],
  ['14', 44, 37, 62, 16, 53],
];
const ADULT_TOPS: readonly TopSize[] = [
  ['XS', 43, 37, 62, 17, 55],
  ['S', 46, 39, 66, 18, 58],
  ['M', 50, 42, 69, 19, 60],
  ['L', 54, 45, 72, 20, 62],
  ['XL', 58, 48, 75, 21, 64],
];
const BLAZERS: readonly TopSize[] = [
  ['S', 49, 41, 70, 0, 59],
  ['M', 52, 43, 73, 0, 61],
  ['L', 55, 45, 75, 0, 63],
];
const KID_PANTS: readonly BottomSize[] = [
  ['10', 30, 40, 60],
  ['12', 32, 42, 66],
  ['14', 34, 45, 71],
];
const ADULT_PANTS: readonly BottomSize[] = [
  ['28', 36, 47, 74],
  ['30', 38, 49, 76],
  ['32', 41, 51, 78],
  ['34', 43, 53, 79],
  ['36', 46, 56, 80],
];
const KID_SKIRTS: readonly BottomSize[] = [
  ['10', 30, 40, 45],
  ['12', 32, 43, 48],
  ['14', 34, 46, 52],
];
const ADULT_SKIRTS: readonly BottomSize[] = [
  ['S', 34, 46, 55],
  ['M', 37, 49, 58],
  ['L', 40, 52, 60],
];

interface Recipe {
  readonly category: Category;
  readonly audience: Audience;
  readonly style: Style;
  readonly sizes: readonly (TopSize | BottomSize)[];
  readonly sleeves: readonly Sleeve[];
  readonly count: number;
}

const RECIPES: readonly Recipe[] = [
  {
    category: 'polo',
    audience: 'school_uniform',
    style: 'any',
    sizes: KID_TOPS,
    sleeves: ['short'],
    count: 20,
  },
  {
    category: 'blouse',
    audience: 'school_uniform',
    style: 'feminine',
    sizes: KID_TOPS,
    sleeves: ['short'],
    count: 14,
  },
  {
    category: 'pants',
    audience: 'school_uniform',
    style: 'masculine',
    sizes: KID_PANTS,
    sleeves: ['none'],
    count: 12,
  },
  {
    category: 'skirt',
    audience: 'school_uniform',
    style: 'feminine',
    sizes: KID_SKIRTS,
    sleeves: ['none'],
    count: 10,
  },
  {
    category: 'polo',
    audience: 'workwear',
    style: 'any',
    sizes: ADULT_TOPS,
    sleeves: ['short'],
    count: 16,
  },
  {
    category: 'tshirt',
    audience: 'workwear',
    style: 'any',
    sizes: ADULT_TOPS,
    sleeves: ['short'],
    count: 12,
  },
  {
    category: 'pants',
    audience: 'workwear',
    style: 'any',
    sizes: ADULT_PANTS,
    sleeves: ['none'],
    count: 12,
  },
  {
    category: 'dress_shirt',
    audience: 'interview',
    style: 'masculine',
    sizes: ADULT_TOPS,
    sleeves: ['long', 'short'],
    count: 16,
  },
  {
    category: 'blouse',
    audience: 'interview',
    style: 'feminine',
    sizes: ADULT_TOPS,
    sleeves: ['long', 'short'],
    count: 10,
  },
  {
    category: 'blazer',
    audience: 'interview',
    style: 'any',
    sizes: BLAZERS,
    sleeves: ['long'],
    count: 8,
  },
  {
    category: 'pants',
    audience: 'interview',
    style: 'any',
    sizes: ADULT_PANTS,
    sleeves: ['none'],
    count: 10,
  },
  {
    category: 'skirt',
    audience: 'interview',
    style: 'feminine',
    sizes: ADULT_SKIRTS,
    sleeves: ['none'],
    count: 10,
  },
];

const CONDITION_POOL: readonly Condition[] = ['like_new', 'good', 'good', 'good', 'fair'];

function measure(
  rand: () => number,
  r: Recipe,
  size: TopSize | BottomSize,
  sleeve: Sleeve,
): GarmentDims {
  if (r.category === 'pants') {
    const [, waist, hip, inseam] = size as BottomSize;
    return {
      waist_flat: jitter(rand, waist),
      hip_flat: jitter(rand, hip),
      inseam: jitter(rand, inseam, 1.5),
    };
  }
  if (r.category === 'skirt') {
    const [, waist, hip, length] = size as BottomSize;
    return {
      waist_flat: jitter(rand, waist),
      hip_flat: jitter(rand, hip),
      length: jitter(rand, length, 1.5),
    };
  }
  const [, chest, shoulder, length, shortSleeve, longSleeve] = size as TopSize;
  const sleeveLen = sleeve === 'long' ? longSleeve : shortSleeve;
  return {
    chest_flat: jitter(rand, chest),
    shoulder: jitter(rand, shoulder, 0.8),
    body_length: jitter(rand, length, 1.5),
    ...(sleeveLen > 0 ? { sleeve: jitter(rand, sleeveLen) } : {}),
  };
}

/** 150 available demo items spread over the three hubs. */
export function demoItems(seed: number): DemoItem[] {
  const rand = mulberry32(seed);
  return RECIPES.flatMap((r) =>
    Array.from({ length: r.count }, () => {
      const size = pick(rand, r.sizes);
      const sleeve = pick(rand, r.sleeves);
      const hubIndex = Math.floor(rand() * DEMO_HUBS.length);
      return {
        hubIndex,
        category: r.category,
        audience: r.audience,
        style: r.style,
        sizeLabel: size[0],
        sleeve,
        condition: pick(rand, CONDITION_POOL),
        measurements: measure(rand, r, size, sleeve),
        schoolName:
          r.audience === 'school_uniform' ? DEMO_HUBS[0]!.name.replace(' (demo)', '') : null,
      };
    }),
  );
}

/** Body measurements (cm) for a demo seeker: an adult job seeker or a teenage student. */
export function demoBody(profile: 'adult' | 'teen', rand: () => number): BodyMeasurements {
  const base =
    profile === 'adult'
      ? { height: 160, chest: 88, waist: 74, hip: 94, shoulder: 39, arm: 56, inseam: 74 }
      : { height: 150, chest: 76, waist: 64, hip: 82, shoulder: 35, arm: 50, inseam: 66 };
  return {
    height: jitter(rand, base.height, 3),
    chest: jitter(rand, base.chest, 2),
    waist: jitter(rand, base.waist, 2),
    hip: jitter(rand, base.hip, 2),
    shoulder: jitter(rand, base.shoulder, 1),
    arm: jitter(rand, base.arm, 1.5),
    inseam: jitter(rand, base.inseam, 2),
  };
}
