CREATE EXTENSION IF NOT EXISTS "uuid-ossp";--> statement-breakpoint
CREATE TYPE "public"."export_status" AS ENUM('created', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."export_type" AS ENUM('contact_csv');--> statement-breakpoint
CREATE TABLE "contact" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"created_at" timestamp(3) DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) DEFAULT now() NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"first_name" varchar,
	"last_name" varchar,
	"email" varchar,
	"phone" varchar,
	"file_uuid" uuid,
	"deleted_at" timestamp(3),
	"discount" integer,
	"avatar_uuid" uuid,
	"birth_date" date,
	"balance" jsonb,
	"address" jsonb
);
--> statement-breakpoint
CREATE TABLE "domain_event_log" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"uuid" uuid DEFAULT uuid_generate_v4() NOT NULL,
	"version" integer NOT NULL,
	"source" varchar NOT NULL,
	"type" varchar NOT NULL,
	"content" jsonb NOT NULL,
	"user_uuid" uuid,
	"trace_id" varchar,
	"subject_type" varchar,
	"subject_id" uuid,
	CONSTRAINT "domain_event_log_created_at_uuid_pk" PRIMARY KEY("created_at","uuid")
);
--> statement-breakpoint
CREATE TABLE "export" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"created_at" timestamp(3) DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) DEFAULT now() NOT NULL,
	"status" "export_status" DEFAULT 'created' NOT NULL,
	"type" "export_type" NOT NULL,
	"file_uuid" uuid,
	"requested_by_user_uuid" uuid NOT NULL,
	"error_message" varchar
);
--> statement-breakpoint
CREATE TABLE "file" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"name" varchar NOT NULL,
	"mime_type" varchar NOT NULL,
	"is_upload_confirmed" boolean DEFAULT false NOT NULL,
	"key" varchar NOT NULL,
	"variants" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"uploader_uuid" uuid,
	"blur_hash" varchar,
	"is_public" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_user_uuid" uuid,
	"type" text NOT NULL,
	"meta" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"created_at" timestamp(3) DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) DEFAULT now() NOT NULL,
	"name" varchar NOT NULL,
	"permissions" varchar[] DEFAULT '{}' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_system_admin" boolean DEFAULT false NOT NULL,
	CONSTRAINT "role_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "typesense_sync" (
	"collection" varchar PRIMARY KEY NOT NULL,
	"last_synced_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"user_id" varchar NOT NULL,
	"created_at" timestamp(3) DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3),
	"email" varchar NOT NULL,
	"first_name" varchar,
	"last_name" varchar,
	CONSTRAINT "user_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "user_notification" (
	"user_uuid" uuid NOT NULL,
	"notification_uuid" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "user_notification_user_uuid_notification_uuid_pk" PRIMARY KEY("user_uuid","notification_uuid")
);
--> statement-breakpoint
CREATE TABLE "user_role" (
	"uuid" uuid PRIMARY KEY DEFAULT uuid_generate_v4() NOT NULL,
	"user_uuid" uuid NOT NULL,
	"role_uuid" uuid NOT NULL,
	CONSTRAINT "user_role_user_uuid_role_uuid_unique" UNIQUE("user_uuid","role_uuid")
);
--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_file_uuid_file_uuid_fk" FOREIGN KEY ("file_uuid") REFERENCES "public"."file"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact" ADD CONSTRAINT "contact_avatar_uuid_file_uuid_fk" FOREIGN KEY ("avatar_uuid") REFERENCES "public"."file"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export" ADD CONSTRAINT "export_file_uuid_file_uuid_fk" FOREIGN KEY ("file_uuid") REFERENCES "public"."file"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export" ADD CONSTRAINT "export_requested_by_user_uuid_user_uuid_fk" FOREIGN KEY ("requested_by_user_uuid") REFERENCES "public"."user"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "file" ADD CONSTRAINT "file_uploader_uuid_user_uuid_fk" FOREIGN KEY ("uploader_uuid") REFERENCES "public"."user"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_created_by_user_uuid_user_uuid_fk" FOREIGN KEY ("created_by_user_uuid") REFERENCES "public"."user"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_notification" ADD CONSTRAINT "user_notification_notification_uuid_notification_uuid_fk" FOREIGN KEY ("notification_uuid") REFERENCES "public"."notification"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_uuid_user_uuid_fk" FOREIGN KEY ("user_uuid") REFERENCES "public"."user"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_role_uuid_role_uuid_fk" FOREIGN KEY ("role_uuid") REFERENCES "public"."role"("uuid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_updated_at_idx" ON "contact" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "contact_deleted_at_idx" ON "contact" USING btree ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "role_is_system_admin_idx" ON "role" USING btree ("is_system_admin") WHERE is_system_admin;--> statement-breakpoint
CREATE UNIQUE INDEX "role_is_default_idx" ON "role" USING btree ("is_default") WHERE is_default;--> statement-breakpoint
CREATE INDEX "user_notification_unread_idx" ON "user_notification" USING btree ("user_uuid","created_at") WHERE "user_notification"."read_at" IS NULL;--> statement-breakpoint
CREATE INDEX "user_notification_notification_uuid_idx" ON "user_notification" USING btree ("notification_uuid");--> statement-breakpoint
CREATE INDEX "user_role_role_uuid_idx" ON "user_role" USING btree ("role_uuid");
--> statement-breakpoint
INSERT INTO "role" ("name", "permissions", "is_default", "is_system_admin") VALUES ('Udda admin', '{all_permissions}', false, true) ON CONFLICT ("name") DO NOTHING;
