CREATE TABLE "device_games" (
	"id" text PRIMARY KEY NOT NULL,
	"key_hash" text NOT NULL,
	"user_id" uuid,
	"guest" boolean NOT NULL,
	"level" smallint NOT NULL,
	"format" jsonb NOT NULL,
	"config" jsonb NOT NULL,
	"rules_version" integer NOT NULL,
	"actions" jsonb NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished" boolean NOT NULL,
	"left_at" timestamp with time zone,
	"winner" smallint,
	"scores" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "device_games" ADD CONSTRAINT "device_games_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "device_games_started" ON "device_games" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "device_games_user" ON "device_games" USING btree ("user_id");