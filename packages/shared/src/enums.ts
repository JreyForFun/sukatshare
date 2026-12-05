export const ROLES = ['seeker', 'donor', 'hub_staff', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const LOCALES = ['en', 'fil'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const AGE_BANDS = ['under_13', '13_17', '18_24', '25_plus'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
export const isMinorAgeBand = (band: AgeBand): boolean => band === 'under_13' || band === '13_17';

export const PURPOSES = ['school', 'interview', 'work'] as const;
export type Purpose = (typeof PURPOSES)[number];

export const CONSENT_KINDS = ['privacy', 'measurement', 'guardian'] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];
export const CONSENT_VERSION = '2026-12-01';

export const MEASUREMENT_METHODS = ['camera', 'manual', 'mixed'] as const;
export type MeasurementMethod = (typeof MEASUREMENT_METHODS)[number];

export const HUB_KINDS = ['school', 'community_center', 'barangay'] as const;
export type HubKind = (typeof HUB_KINDS)[number];

export const CATEGORIES = [
  'polo',
  'blouse',
  'dress_shirt',
  'tshirt',
  'pants',
  'skirt',
  'blazer',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type CategoryGroup = 'top' | 'outer' | 'bottom';
const GROUP_BY_CATEGORY: Readonly<Record<Category, CategoryGroup>> = {
  polo: 'top',
  blouse: 'top',
  dress_shirt: 'top',
  tshirt: 'top',
  blazer: 'outer',
  pants: 'bottom',
  skirt: 'bottom',
};
export const categoryGroup = (c: Category): CategoryGroup => GROUP_BY_CATEGORY[c];

export const AUDIENCES = ['school_uniform', 'interview', 'workwear'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const STYLES = ['any', 'masculine', 'feminine'] as const;
export type Style = (typeof STYLES)[number];

export const SLEEVES = ['short', 'long', 'none'] as const;
export type Sleeve = (typeof SLEEVES)[number];

export const CONDITIONS = ['like_new', 'good', 'fair'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const ITEM_STATUSES = ['available', 'reserved', 'collected', 'withdrawn'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const DONATION_STATUSES = ['pledged', 'received', 'cancelled'] as const;
export type DonationStatus = (typeof DONATION_STATUSES)[number];

export const RESERVATION_STATUSES = [
  'active',
  'collected',
  'expired',
  'cancelled',
  'no_show',
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const FEEDBACK_RESULTS = ['fits', 'too_small', 'too_big', 'other'] as const;
export type FeedbackResult = (typeof FEEDBACK_RESULTS)[number];

export const MAX_ACTIVE_RESERVATIONS = 3;
export const RESERVATION_HOLD_HOURS = 72;
export const PICKUP_CODE_LENGTH = 6;
/** Uppercase letters and digits without 0/O, 1/I/L. */
export const PICKUP_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
