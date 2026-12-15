CREATE TABLE "api"."day_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"date" text NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"member_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api"."dependents" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"name" text NOT NULL,
	"age" integer,
	"photo" text,
	"status" text DEFAULT 'bien' NOT NULL,
	"location" text DEFAULT 'En casa' NOT NULL,
	"status_at" timestamp with time zone DEFAULT now() NOT NULL,
	"allergies" text DEFAULT '' NOT NULL,
	"medications" text DEFAULT '' NOT NULL,
	"medical_notes" text DEFAULT '' NOT NULL,
	"contacts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api"."expenses" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"member_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"category" text NOT NULL,
	"concept" text NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"date" text NOT NULL,
	"receipt_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api"."families" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"invite_code" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "families_invite_code_unique" UNIQUE("invite_code")
);
--> statement-breakpoint
CREATE TABLE "api"."family_members" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"relation" text DEFAULT '' NOT NULL,
	"role" text NOT NULL,
	"color" text NOT NULL,
	"phone" text,
	"last_read_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "family_members_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "api"."messages" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"member_id" text NOT NULL,
	"text" text NOT NULL,
	"urgent" integer DEFAULT 0 NOT NULL,
	"reactions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api"."shifts" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"date" text NOT NULL,
	"start" text NOT NULL,
	"end" text NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"for_name" text DEFAULT '' NOT NULL,
	"caregiver_id" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api"."task_done" (
	"id" text PRIMARY KEY NOT NULL,
	"task_id" text NOT NULL,
	"family_id" text NOT NULL,
	"date" text NOT NULL,
	"member_id" text NOT NULL,
	"done_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "api"."tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL,
	"date" text,
	"time" text NOT NULL,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"for_name" text DEFAULT '' NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"assignee_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "dependents_family_idx" ON "api"."dependents" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "expenses_family_date_idx" ON "api"."expenses" USING btree ("family_id","date");--> statement-breakpoint
CREATE INDEX "family_members_family_idx" ON "api"."family_members" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "messages_family_created_idx" ON "api"."messages" USING btree ("family_id","created_at");--> statement-breakpoint
CREATE INDEX "shifts_family_date_idx" ON "api"."shifts" USING btree ("family_id","date");--> statement-breakpoint
CREATE INDEX "tasks_family_idx" ON "api"."tasks" USING btree ("family_id");