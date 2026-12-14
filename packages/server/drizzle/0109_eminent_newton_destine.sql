CREATE TYPE "public"."server_party_treasury_operation_kind" AS ENUM('contribute_bank', 'deposit_cash', 'purchase', 'set_officer_spending', 'begin_dissolution', 'cancel_dissolution', 'dissolve');--> statement-breakpoint
CREATE TYPE "public"."server_party_treasury_source" AS ENUM('block', 'automation', 'system');--> statement-breakpoint
CREATE TYPE "public"."server_party_treasury_status" AS ENUM('active', 'closing', 'archived');--> statement-breakpoint
CREATE TYPE "public"."server_party_treasury_transaction_type" AS ENUM('contribution_bank', 'contribution_cash', 'purchase', 'permission_change', 'forfeit');--> statement-breakpoint
ALTER TYPE "public"."player_balance_transaction_type" ADD VALUE 'treasury_contribution';--> statement-breakpoint
CREATE TABLE "server_party_treasury" (
	"id" serial PRIMARY KEY NOT NULL,
	"server_id" integer NOT NULL,
	"team_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"balance" bigint DEFAULT 0 NOT NULL,
	"officer_spending" boolean DEFAULT false NOT NULL,
	"status" "server_party_treasury_status" DEFAULT 'active' NOT NULL,
	"revision" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "uq_server_party_treasury_team" UNIQUE("server_id","team_id"),
	CONSTRAINT "chk_server_party_treasury_balance" CHECK ("server_party_treasury"."balance" >= 0),
	CONSTRAINT "chk_server_party_treasury_revision" CHECK ("server_party_treasury"."revision" >= 0),
	CONSTRAINT "chk_server_party_treasury_archived" CHECK (("server_party_treasury"."status"::text = 'archived') = ("server_party_treasury"."archived_at" IS NOT NULL)
        AND ("server_party_treasury"."status"::text <> 'archived' OR "server_party_treasury"."balance" = 0))
);
--> statement-breakpoint
CREATE TABLE "server_party_treasury_operation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"treasury_id" integer NOT NULL,
	"kind" "server_party_treasury_operation_kind" NOT NULL,
	"request_hash" text NOT NULL,
	"actor_uuid" uuid,
	"actor_rank" "party_member_rank",
	"source" "server_party_treasury_source" NOT NULL,
	"block_id" uuid,
	"block_dimension" varchar(255),
	"block_x" integer,
	"block_y" integer,
	"block_z" integer,
	"status_code" integer,
	"response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_server_party_treasury_operation_treasury" UNIQUE("treasury_id","id"),
	CONSTRAINT "chk_server_party_treasury_operation_result" CHECK (("server_party_treasury_operation"."status_code" IS NULL AND "server_party_treasury_operation"."response" IS NULL)
        OR (
          "server_party_treasury_operation"."status_code" IS NOT NULL
          AND ("server_party_treasury_operation"."status_code" BETWEEN 200 AND 299 OR "server_party_treasury_operation"."status_code" BETWEEN 400 AND 499)
          AND "server_party_treasury_operation"."response" IS NOT NULL
          AND jsonb_typeof("server_party_treasury_operation"."response") = 'object'
        )),
	CONSTRAINT "chk_server_party_treasury_operation_actor" CHECK (("server_party_treasury_operation"."actor_uuid" IS NULL) = ("server_party_treasury_operation"."actor_rank" IS NULL)
        AND ("server_party_treasury_operation"."source"::text <> 'block' OR "server_party_treasury_operation"."actor_uuid" IS NOT NULL)
        AND ("server_party_treasury_operation"."source"::text <> 'automation' OR "server_party_treasury_operation"."actor_uuid" IS NULL)),
	CONSTRAINT "chk_server_party_treasury_operation_block" CHECK (num_nulls("server_party_treasury_operation"."block_dimension", "server_party_treasury_operation"."block_x", "server_party_treasury_operation"."block_y", "server_party_treasury_operation"."block_z") IN (0, 4))
);
--> statement-breakpoint
CREATE TABLE "server_party_treasury_transaction" (
	"id" serial PRIMARY KEY NOT NULL,
	"treasury_id" integer NOT NULL,
	"operation_id" uuid NOT NULL,
	"type" "server_party_treasury_transaction_type" NOT NULL,
	"amount" bigint NOT NULL,
	"balance_before" bigint NOT NULL,
	"balance_after" bigint NOT NULL,
	"purpose" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_server_party_treasury_transaction_type" UNIQUE("operation_id","type"),
	CONSTRAINT "chk_server_party_treasury_transaction_balance" CHECK ("server_party_treasury_transaction"."balance_before" >= 0
        AND "server_party_treasury_transaction"."balance_after" >= 0
        AND "server_party_treasury_transaction"."balance_before" + "server_party_treasury_transaction"."amount" = "server_party_treasury_transaction"."balance_after"),
	CONSTRAINT "chk_server_party_treasury_transaction_amount" CHECK (CASE "server_party_treasury_transaction"."type"::text
          WHEN 'contribution_bank' THEN "server_party_treasury_transaction"."amount" > 0
          WHEN 'contribution_cash' THEN "server_party_treasury_transaction"."amount" > 0
          WHEN 'purchase' THEN "server_party_treasury_transaction"."amount" < 0 AND NULLIF(btrim("server_party_treasury_transaction"."purpose"), '') IS NOT NULL
          WHEN 'permission_change' THEN "server_party_treasury_transaction"."amount" = 0
          WHEN 'forfeit' THEN "server_party_treasury_transaction"."amount" < 0 AND "server_party_treasury_transaction"."balance_after" = 0
          ELSE false
        END)
);
--> statement-breakpoint
ALTER TABLE "server_party_treasury" ADD CONSTRAINT "server_party_treasury_server_id_server_id_fk" FOREIGN KEY ("server_id") REFERENCES "public"."server"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "server_party_treasury_operation" ADD CONSTRAINT "fk_server_party_treasury_operation_treasury" FOREIGN KEY ("treasury_id") REFERENCES "public"."server_party_treasury"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "server_party_treasury_transaction" ADD CONSTRAINT "fk_server_party_treasury_transaction_operation" FOREIGN KEY ("treasury_id","operation_id") REFERENCES "public"."server_party_treasury_operation"("treasury_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_server_party_treasury_operation_history" ON "server_party_treasury_operation" USING btree ("treasury_id","created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "idx_server_party_treasury_operation_actor" ON "server_party_treasury_operation" USING btree ("actor_uuid") WHERE actor_uuid IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_server_party_treasury_transaction_history" ON "server_party_treasury_transaction" USING btree ("treasury_id","id" DESC NULLS FIRST);