CREATE TABLE "guests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "guests_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "match_actions" (
	"match_id" text NOT NULL,
	"seq" integer NOT NULL,
	"key" uuid,
	"at" bigint NOT NULL,
	"action" jsonb NOT NULL,
	CONSTRAINT "match_actions_match_id_seq_pk" PRIMARY KEY("match_id","seq"),
	CONSTRAINT "match_actions_key" UNIQUE("match_id","key")
);
--> statement-breakpoint
CREATE TABLE "match_players" (
	"match_id" text NOT NULL,
	"slot" smallint NOT NULL,
	"guest_id" uuid NOT NULL,
	"seed_hash" text,
	"seed" text,
	"seed_failed_at" timestamp with time zone,
	CONSTRAINT "match_players_match_id_slot_pk" PRIMARY KEY("match_id","slot"),
	CONSTRAINT "match_players_once" UNIQUE("match_id","guest_id")
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"format" jsonb NOT NULL,
	"config" jsonb NOT NULL,
	"clock" text NOT NULL,
	"clock_settings" jsonb NOT NULL,
	"rules_version" integer NOT NULL,
	"dice_version" integer NOT NULL,
	"server_seed" text,
	"server_hash" text,
	"rematch_of" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	CONSTRAINT "matches_rematch_of_unique" UNIQUE("rematch_of")
);
--> statement-breakpoint
CREATE TABLE "server_state" (
	"id" smallint PRIMARY KEY NOT NULL,
	"alive_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "match_actions" ADD CONSTRAINT "match_actions_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_guest_id_guests_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "match_players_guest" ON "match_players" USING btree ("guest_id");--> statement-breakpoint
CREATE INDEX "matches_status" ON "matches" USING btree ("status");