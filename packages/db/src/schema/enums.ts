import { pgEnum } from 'drizzle-orm/pg-core';
import {
  AGE_BANDS,
  AUDIENCES,
  CATEGORIES,
  CONDITIONS,
  CONSENT_KINDS,
  DONATION_STATUSES,
  FEEDBACK_RESULTS,
  HUB_KINDS,
  ITEM_STATUSES,
  LOCALES,
  MEASUREMENT_METHODS,
  PURPOSES,
  RESERVATION_STATUSES,
  ROLES,
  SLEEVES,
  STYLES,
} from '@sukatshare/shared';

export const roleEnum = pgEnum('role', ROLES);
export const localeEnum = pgEnum('locale', LOCALES);
export const ageBandEnum = pgEnum('age_band', AGE_BANDS);
export const purposeEnum = pgEnum('purpose', PURPOSES);
export const consentKindEnum = pgEnum('consent_kind', CONSENT_KINDS);
export const measurementMethodEnum = pgEnum('measurement_method', MEASUREMENT_METHODS);
export const hubKindEnum = pgEnum('hub_kind', HUB_KINDS);
export const categoryEnum = pgEnum('category', CATEGORIES);
export const audienceEnum = pgEnum('audience', AUDIENCES);
export const styleEnum = pgEnum('style', STYLES);
export const sleeveEnum = pgEnum('sleeve', SLEEVES);
export const conditionEnum = pgEnum('condition', CONDITIONS);
export const itemStatusEnum = pgEnum('item_status', ITEM_STATUSES);
export const donationStatusEnum = pgEnum('donation_status', DONATION_STATUSES);
export const reservationStatusEnum = pgEnum('reservation_status', RESERVATION_STATUSES);
export const feedbackResultEnum = pgEnum('feedback_result', FEEDBACK_RESULTS);
