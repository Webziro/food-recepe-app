CREATE TABLE "tester_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"device_id" text NOT NULL,
	"session_id" text NOT NULL,
	"date" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_ping_at" timestamp with time zone DEFAULT now() NOT NULL,
	"duration_minutes" integer DEFAULT 1 NOT NULL,
	"is_authenticated" boolean DEFAULT false NOT NULL,
	CONSTRAINT "tester_sessions_session_id_unique" UNIQUE("session_id")
);
--> statement-breakpoint
CREATE INDEX "tester_sessions_date_idx" ON "tester_sessions" USING btree ("date");--> statement-breakpoint
CREATE INDEX "tester_sessions_device_id_idx" ON "tester_sessions" USING btree ("device_id");