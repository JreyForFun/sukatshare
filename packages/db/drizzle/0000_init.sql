CREATE TYPE "public"."age_band" AS ENUM('under_13', '13_17', '18_24', '25_plus');--> statement-breakpoint
CREATE TYPE "public"."audience" AS ENUM('school_uniform', 'interview', 'workwear');--> statement-breakpoint
CREATE TYPE "public"."category" AS ENUM('polo', 'blouse', 'dress_shirt', 'tshirt', 'pants', 'skirt', 'blazer');--> statement-breakpoint
CREATE TYPE "public"."condition" AS ENUM('like_new', 'good', 'fair');--> statement-breakpoint
CREATE TYPE "public"."consent_kind" AS ENUM('privacy', 'measurement', 'guardian');--> statement-breakpoint
CREATE TYPE "public"."donation_status" AS ENUM('pledged', 'received', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."feedback_result" AS ENUM('fits', 'too_small', 'too_big', 'other');--> statement-breakpoint
CREATE TYPE "public"."hub_kind" AS ENUM('school', 'community_center', 'barangay');--> statement-breakpoint
CREATE TYPE "public"."item_status" AS ENUM('available', 'reserved', 'collected', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."locale" AS ENUM('en', 'fil');--> statement-breakpoint
CREATE TYPE "public"."measurement_method" AS ENUM('camera', 'manual', 'mixed');--> statement-breakpoint
CREATE TYPE "public"."purpose" AS ENUM('school', 'interview', 'work');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('active', 'collected', 'expired', 'cancelled', 'no_show');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('seeker', 'donor', 'hub_staff', 'admin');--> statement-breakpoint
CREATE TYPE "public"."sleeve" AS ENUM('short', 'long', 'none');--> statement-breakpoint
CREATE TYPE "public"."style" AS ENUM('any', 'masculine', 'feminine');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "role" DEFAULT 'seeker' NOT NULL,
	"locale" "locale" DEFAULT 'en' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hub_staff" (
	"hub_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	CONSTRAINT "hub_staff_hub_id_user_id_pk" PRIMARY KEY("hub_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "hubs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" "hub_kind" NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"hours" text DEFAULT '' NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hubs_lat_range" CHECK ("hubs"."lat" is null or "hubs"."lat" between -90 and 90),
	CONSTRAINT "hubs_lng_range" CHECK ("hubs"."lng" is null or "hubs"."lng" between -180 and 180)
);
--> statement-breakpoint
CREATE TABLE "consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" "consent_kind" NOT NULL,
	"version" text NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "consents_revoked_after_granted" CHECK ("consents"."revoked_at" is null or "consents"."revoked_at" >= "consents"."granted_at")
);
--> statement-breakpoint
CREATE TABLE "measurement_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"method" "measurement_method" NOT NULL,
	"ciphertext" "bytea" NOT NULL,
	"iv" "bytea" NOT NULL,
	"auth_tag" "bytea" NOT NULL,
	"key_version" integer NOT NULL,
	"calibrated" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "measurement_key_version_positive" CHECK ("measurement_sets"."key_version" > 0),
	CONSTRAINT "measurement_iv_len" CHECK (octet_length("measurement_sets"."iv") = 12),
	CONSTRAINT "measurement_tag_len" CHECK (octet_length("measurement_sets"."auth_tag") = 16)
);
--> statement-breakpoint
CREATE TABLE "seeker_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"age_band" "age_band" NOT NULL,
	"purpose" "purpose" NOT NULL,
	"is_minor" boolean NOT NULL,
	"guardian_name" text,
	"guardian_contact" text,
	"guardian_consent_at" timestamp with time zone,
	"room_to_grow" boolean NOT NULL,
	"preferred_hub_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seeker_minor_matches_age_band" CHECK ("seeker_profiles"."is_minor" = ("seeker_profiles"."age_band" in ('under_13', '13_17'))),
	CONSTRAINT "seeker_minor_has_guardian" CHECK (not "seeker_profiles"."is_minor" or ("seeker_profiles"."guardian_name" is not null and "seeker_profiles"."guardian_contact" is not null and "seeker_profiles"."guardian_consent_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "donations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"donor_id" text,
	"hub_id" uuid NOT NULL,
	"description" text NOT NULL,
	"est_items" integer NOT NULL,
	"status" "donation_status" DEFAULT 'pledged' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"received_at" timestamp with time zone,
	CONSTRAINT "donations_est_items_positive" CHECK ("donations"."est_items" > 0)
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hub_id" uuid NOT NULL,
	"category" "category" NOT NULL,
	"audience" "audience" NOT NULL,
	"school_name" text,
	"style" "style" DEFAULT 'any' NOT NULL,
	"size_label" text NOT NULL,
	"sleeve" "sleeve" NOT NULL,
	"condition" "condition" NOT NULL,
	"measurements" jsonb NOT NULL,
	"photo_key" text,
	"status" "item_status" DEFAULT 'available' NOT NULL,
	"donation_id" uuid,
	"intake_by" text,
	"intake_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text,
	CONSTRAINT "items_measurements_object" CHECK (jsonb_typeof("items"."measurements") = 'object')
);
--> statement-breakpoint
CREATE TABLE "fit_feedback" (
	"reservation_id" uuid PRIMARY KEY NOT NULL,
	"result" "feedback_result" NOT NULL,
	"dims" jsonb,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"seeker_id" text,
	"status" "reservation_status" DEFAULT 'active' NOT NULL,
	"pickup_code_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"collected_at" timestamp with time zone,
	"collected_by" text,
	CONSTRAINT "reservations_expiry_after_create" CHECK ("reservations"."expires_at" > "reservations"."created_at"),
	CONSTRAINT "reservations_collected_consistent" CHECK (("reservations"."status" = 'collected') = ("reservations"."collected_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" text,
	"name" text NOT NULL,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "impact_settings" (
	"category" "category" PRIMARY KEY NOT NULL,
	"avg_weight_kg" numeric(6, 3) NOT NULL,
	"avg_new_price_php" numeric(10, 2) NOT NULL,
	CONSTRAINT "impact_weight_positive" CHECK ("impact_settings"."avg_weight_kg" > 0),
	CONSTRAINT "impact_price_nonnegative" CHECK ("impact_settings"."avg_new_price_php" >= 0)
);
--> statement-breakpoint
CREATE TABLE "impact_snapshots" (
	"day" date PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "rate_limits_count_nonnegative" CHECK ("rate_limits"."count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hub_staff" ADD CONSTRAINT "hub_staff_hub_id_hubs_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."hubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hub_staff" ADD CONSTRAINT "hub_staff_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "measurement_sets" ADD CONSTRAINT "measurement_sets_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seeker_profiles" ADD CONSTRAINT "seeker_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seeker_profiles" ADD CONSTRAINT "seeker_profiles_preferred_hub_id_hubs_id_fk" FOREIGN KEY ("preferred_hub_id") REFERENCES "public"."hubs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_id_user_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_hub_id_hubs_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."hubs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_hub_id_hubs_id_fk" FOREIGN KEY ("hub_id") REFERENCES "public"."hubs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_donation_id_donations_id_fk" FOREIGN KEY ("donation_id") REFERENCES "public"."donations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_intake_by_user_id_fk" FOREIGN KEY ("intake_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fit_feedback" ADD CONSTRAINT "fit_feedback_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_seeker_id_user_id_fk" FOREIGN KEY ("seeker_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_collected_by_user_id_fk" FOREIGN KEY ("collected_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_index" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_index" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_index" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "hub_staff_user_id_index" ON "hub_staff" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "consents_user_id_index" ON "consents" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "measurement_sets_user_id_created_at_index" ON "measurement_sets" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "seeker_profiles_preferred_hub_id_index" ON "seeker_profiles" USING btree ("preferred_hub_id");--> statement-breakpoint
CREATE INDEX "donations_donor_id_index" ON "donations" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "donations_hub_id_status_index" ON "donations" USING btree ("hub_id","status");--> statement-breakpoint
CREATE INDEX "items_available_by_category" ON "items" USING btree ("category","hub_id") WHERE "items"."status" = 'available';--> statement-breakpoint
CREATE INDEX "items_hub_id_status_intake_at_index" ON "items" USING btree ("hub_id","status","intake_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "items_intake_by_index" ON "items" USING btree ("intake_by");--> statement-breakpoint
CREATE INDEX "items_donation_id_index" ON "items" USING btree ("donation_id") WHERE "items"."donation_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "reservations_one_active_per_item" ON "reservations" USING btree ("item_id") WHERE "reservations"."status" = 'active';--> statement-breakpoint
CREATE INDEX "reservations_seeker_id_status_index" ON "reservations" USING btree ("seeker_id","status");--> statement-breakpoint
CREATE INDEX "reservations_status_expires_at_index" ON "reservations" USING btree ("status","expires_at");--> statement-breakpoint
CREATE INDEX "reservations_item_id_index" ON "reservations" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "reservations_collected_by_index" ON "reservations" USING btree ("collected_by");--> statement-breakpoint
CREATE INDEX "reservations_collected_at" ON "reservations" USING btree ("collected_at") WHERE "reservations"."status" = 'collected';--> statement-breakpoint
CREATE INDEX "audit_log_at_index" ON "audit_log" USING btree ("at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_log_actor_id_index" ON "audit_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "audit_log_entity_entity_id_index" ON "audit_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "events_name_at_index" ON "events" USING btree ("name","at");--> statement-breakpoint
CREATE INDEX "events_user_id_index" ON "events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "notifications_user_id_created_at_index" ON "notifications" USING btree ("user_id","created_at" DESC NULLS LAST);