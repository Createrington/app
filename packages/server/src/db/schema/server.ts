import {
  pgTable,
  serial,
  integer,
  bigint,
  text,
  boolean,
  varchar,
  timestamp,
  uuid,
  jsonb,
  index,
  uniqueIndex,
  unique,
  check,
  foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import {
  partyMemberRankEnum,
  serverMaintenanceScheduleStatusEnum,
  serverPartyTreasuryOperationKindEnum,
  serverPartyTreasurySourceEnum,
  serverPartyTreasuryStatusEnum,
  serverPartyTreasuryTransactionTypeEnum,
} from "./enums";

// --- server (referenced by many tables) ---

export const server = pgTable("server", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  identifier: text("identifier").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// --- server_maintenance_schedule ---
// One row per maintenance window, whether scheduled ahead of time or started
// instantly (scheduled_at = started_at). Status transitions:
// scheduled → active → completed | cancelled. applied_at records when the
// Maintenance Mode mod confirmed the window over RCON; an active row with
// applied_at NULL is still waiting for the game server to become reachable.
// estimated_minutes is NULL for instant windows.

export const serverMaintenanceSchedule = pgTable(
  "server_maintenance_schedule",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id),
    status: serverMaintenanceScheduleStatusEnum("status")
      .notNull()
      .default("scheduled"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    estimatedMinutes: integer("estimated_minutes"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
    // Mod-side `schedule untilRestart`: the mod turns itself off at the next
    // server stop, which the reconciler then mirrors into this row.
    untilRestart: boolean("until_restart").notNull().default(false),
    scheduledByDiscordId: text("scheduled_by_discord_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_server_maintenance_schedule_server_status").on(
      table.serverId,
      table.status,
    ),
    // At most one open (scheduled or active) window per server.
    uniqueIndex("idx_server_maintenance_schedule_open")
      .on(table.serverId)
      .where(sql`${table.status} IN ('scheduled', 'active')`),
  ],
);

// --- server_maintenance_setting ---
// Per-server Maintenance Mode presentation pushed to the mod over RCON
// (`maintenance setMotd` / `setMessage`). NULL means "use the built-in
// preset". One row per server, created lazily on first edit.

export const serverMaintenanceSetting = pgTable(
  "server_maintenance_setting",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id, { onDelete: "cascade" }),
    // MOTD shown in the server list while maintenance is on. Legacy & colour
    // codes plus newlines; the app translates & to § before pushing (the
    // mod's MiniMessage path is unreliable, see services/maintenance/mmode.ts).
    motd: text("motd"),
    // Kick / join-denied message shown to players who are not allowed in.
    message: text("message"),
    updatedByDiscordId: text("updated_by_discord_id"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_server_maintenance_setting_server").on(table.serverId),
  ],
);

// --- server_maintenance_allowed_player ---
// Players allowed to join while maintenance is on, on top of admins (admins
// are derived from the admin table at sync time and never stored here). The
// mod keeps its own copy in mmode.json; this table is the source of truth the
// backend reconciles it against. One row per (server, player).

export const serverMaintenanceAllowedPlayer = pgTable(
  "server_maintenance_allowed_player",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id, { onDelete: "cascade" }),
    playerUuid: uuid("player_uuid").notNull(),
    addedByDiscordId: text("added_by_discord_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_server_maintenance_allowed_player_unique").on(
      table.serverId,
      table.playerUuid,
    ),
    index("idx_server_maintenance_allowed_player_server").on(table.serverId),
  ],
);

// --- server_party ---
// FTB Teams parties as core reports them (party_sync). One row per
// (server, party), upserted by team_id so id and first_seen_at survive syncs;
// parties missing from a snapshot are deleted and synced_at is the last
// snapshot that carried the party. tag_code is the team tag design
// code (CRP1:...) and tag its 4 letters, both NULL when the party has no tag or
// core sent a code that does not parse. No foreign key to player on the UUID
// columns of these tables: they join player at read time where a row exists.

export const serverParty = pgTable(
  "server_party",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id, { onDelete: "cascade" }),
    teamId: uuid("team_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description").notNull().default(""),
    // RGB packed into one int, as FTB Teams stores it
    color: integer("color").notNull(),
    freeToJoin: boolean("free_to_join").notNull().default(false),
    ownerUuid: uuid("owner_uuid").notNull(),
    tagCode: text("tag_code"),
    tag: varchar("tag", { length: 4 }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    syncedAt: timestamp("synced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_server_party_unique").on(table.serverId, table.teamId),
    index("idx_server_party_tag").on(table.serverId, table.tag),
  ],
);

// --- server_party_member ---
// Party members with their FTB Teams rank. claim_count and forceload_count are
// the OPAC counters of that player as OPAC reports them: with party-owned
// claims (the server's setting) the party's claims sit under its owner, so a
// party total is the sum over its members. NULL when OPAC is not installed.

export const serverPartyMember = pgTable(
  "server_party_member",
  {
    id: serial("id").primaryKey(),
    partyId: integer("party_id")
      .notNull()
      .references(() => serverParty.id, { onDelete: "cascade" }),
    minecraftUuid: uuid("minecraft_uuid").notNull(),
    rank: partyMemberRankEnum("rank").notNull(),
    claimCount: integer("claim_count"),
    forceloadCount: integer("forceload_count"),
  },
  (table) => [
    uniqueIndex("idx_server_party_member_unique").on(
      table.partyId,
      table.minecraftUuid,
    ),
    index("idx_server_party_member_player").on(table.minecraftUuid),
  ],
);

// --- server_party_ally ---
// Players holding the FTB Teams ally rank in a party (allies are players, not
// parties, in FTB Teams).

export const serverPartyAlly = pgTable(
  "server_party_ally",
  {
    id: serial("id").primaryKey(),
    partyId: integer("party_id")
      .notNull()
      .references(() => serverParty.id, { onDelete: "cascade" }),
    minecraftUuid: uuid("minecraft_uuid").notNull(),
  },
  (table) => [
    uniqueIndex("idx_server_party_ally_unique").on(
      table.partyId,
      table.minecraftUuid,
    ),
    index("idx_server_party_ally_player").on(table.minecraftUuid),
  ],
);

// --- server_party_claim ---
// Every OPAC claimed chunk of a server as core reports it (party_sync with
// syncClaims). owner_uuid is the UUID OPAC files the chunk under: with
// party-owned claims (the server's setting) a party's chunks sit under its
// owner's UUID, which joins server_party.owner_uuid at read time; OPAC's server
// UUID is stored like any owner. forceloaded chunks are claimed as well. The
// whole set of a server is replaced in one transaction whenever the snapshot
// hash changed.

export const serverPartyClaim = pgTable(
  "server_party_claim",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id, { onDelete: "cascade" }),
    dimension: varchar("dimension", { length: 255 }).notNull(),
    chunkX: integer("chunk_x").notNull(),
    chunkZ: integer("chunk_z").notNull(),
    ownerUuid: uuid("owner_uuid").notNull(),
    forceloaded: boolean("forceloaded").notNull().default(false),
  },
  (table) => [
    uniqueIndex("idx_server_party_claim_unique").on(
      table.serverId,
      table.dimension,
      table.chunkX,
      table.chunkZ,
    ),
    index("idx_server_party_claim_owner").on(table.serverId, table.ownerUuid),
  ],
);

// --- server_party_claim_sync ---
// Last claim snapshot a server sent: the content hash core computed, so a
// resend with the same hash only moves synced_at, and the chunk count stored
// with it. One row per server, created on the first snapshot.

export const serverPartyClaimSync = pgTable(
  "server_party_claim_sync",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id, { onDelete: "cascade" }),
    hash: varchar("hash", { length: 64 }).notNull(),
    chunkCount: integer("chunk_count").notNull(),
    syncedAt: timestamp("synced_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("idx_server_party_claim_sync_server").on(table.serverId),
  ],
);

// --- server_party_treasury ---
// Shared money account of an FTB Teams party, keyed by (server, team_id) and
// created on first use. Deliberately not tied to server_party: that row is
// rewritten by every sync and deleted when a snapshot omits the party, and
// neither may touch money. FTB Teams gives every party a random UUID, so a
// party recreated under the same name or owner gets a fresh account. balance
// follows player_balance (bigint, 3 implicit decimals). revision moves on every
// permission or lifecycle change, so a confirmation made against an older state
// is rejected. name is the last name core reported, kept so an archived account
// stays readable. A party that disbands during a season keeps its archived
// account and receipts. Accounts belong to their server row and are never
// carried into another season: retiring a season's server removes its accounts
// in an explicit cleanup, so there is no season column.

export const serverPartyTreasury = pgTable(
  "server_party_treasury",
  {
    id: serial("id").primaryKey(),
    serverId: integer("server_id")
      .notNull()
      .references(() => server.id),
    teamId: uuid("team_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    balance: bigint("balance", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    // Officers may buy only while the owner has turned this on
    officerSpending: boolean("officer_spending").notNull().default(false),
    status: serverPartyTreasuryStatusEnum("status").notNull().default("active"),
    revision: integer("revision").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (table) => [
    unique("uq_server_party_treasury_team").on(table.serverId, table.teamId),
    check("chk_server_party_treasury_balance", sql`${table.balance} >= 0`),
    check("chk_server_party_treasury_revision", sql`${table.revision} >= 0`),
    check(
      "chk_server_party_treasury_archived",
      sql`(${table.status}::text = 'archived') = (${table.archivedAt} IS NOT NULL)
        AND (${table.status}::text <> 'archived' OR ${table.balance} = 0)`,
    ),
  ],
);

// --- server_party_treasury_operation ---
// One row per request that can change a treasury, keyed by the UUID the caller
// generates before sending. Claimed at the start of the request transaction and
// filled with the final status and response before commit, so a repeat returns
// the stored answer and a lost reply can be fetched by id. Rows never expire:
// this is the receipt. request_hash covers the team, the actor and the body; a
// repeat with a different hash is rejected. The row owns the audit context of
// every ledger entry it writes: the acting player with the FTB Teams rank the
// game server asserted, and the Treasury block the request came through.
// block_id is the placed block instance and never an authorization.

export const serverPartyTreasuryOperation = pgTable(
  "server_party_treasury_operation",
  {
    id: uuid("id").primaryKey(),
    treasuryId: integer("treasury_id").notNull(),
    kind: serverPartyTreasuryOperationKindEnum("kind").notNull(),
    requestHash: text("request_hash").notNull(),
    actorUuid: uuid("actor_uuid"),
    actorRank: partyMemberRankEnum("actor_rank"),
    source: serverPartyTreasurySourceEnum("source").notNull(),
    blockId: uuid("block_id"),
    blockDimension: varchar("block_dimension", { length: 255 }),
    blockX: integer("block_x"),
    blockY: integer("block_y"),
    blockZ: integer("block_z"),
    // NULL only while the claiming transaction is still open
    statusCode: integer("status_code"),
    response: jsonb("response"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "fk_server_party_treasury_operation_treasury",
      columns: [table.treasuryId],
      foreignColumns: [serverPartyTreasury.id],
    }),
    // Target of the ledger's composite foreign key
    unique("uq_server_party_treasury_operation_treasury").on(
      table.treasuryId,
      table.id,
    ),
    index("idx_server_party_treasury_operation_history").on(
      table.treasuryId,
      table.createdAt.desc().nullsFirst(),
    ),
    index("idx_server_party_treasury_operation_actor")
      .on(table.actorUuid)
      .where(sql`actor_uuid IS NOT NULL`),
    check(
      "chk_server_party_treasury_operation_result",
      sql`(${table.statusCode} IS NULL AND ${table.response} IS NULL)
        OR (
          ${table.statusCode} IS NOT NULL
          AND (${table.statusCode} BETWEEN 200 AND 299 OR ${table.statusCode} BETWEEN 400 AND 499)
          AND ${table.response} IS NOT NULL
          AND jsonb_typeof(${table.response}) = 'object'
        )`,
    ),
    check(
      "chk_server_party_treasury_operation_actor",
      sql`(${table.actorUuid} IS NULL) = (${table.actorRank} IS NULL)
        AND (${table.source}::text <> 'block' OR ${table.actorUuid} IS NOT NULL)
        AND (${table.source}::text <> 'automation' OR ${table.actorUuid} IS NULL)`,
    ),
    check(
      "chk_server_party_treasury_operation_block",
      sql`num_nulls(${table.blockDimension}, ${table.blockX}, ${table.blockY}, ${table.blockZ}) IN (0, 4)`,
    ),
  ],
);

// --- server_party_treasury_transaction ---
// Append-only history of a treasury, written in posting order from the locked
// account balance. Money rows carry a signed amount and the balance on both
// sides; permission_change rows carry 0 and describe the change in metadata.
// One operation writes at most one row of each type: a purchase covered partly
// from the buyer's own balance is a contribution_bank row followed by a
// purchase row. Actor, rank, source and block are read from the operation. The
// checks compare the enum as text so a later migration can add a value and
// extend them in one transaction.

export const serverPartyTreasuryTransaction = pgTable(
  "server_party_treasury_transaction",
  {
    id: serial("id").primaryKey(),
    treasuryId: integer("treasury_id").notNull(),
    operationId: uuid("operation_id").notNull(),
    type: serverPartyTreasuryTransactionTypeEnum("type").notNull(),
    amount: bigint("amount", { mode: "bigint" }).notNull(),
    balanceBefore: bigint("balance_before", { mode: "bigint" }).notNull(),
    balanceAfter: bigint("balance_after", { mode: "bigint" }).notNull(),
    // What a purchase bought
    purpose: text("purpose"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "fk_server_party_treasury_transaction_operation",
      columns: [table.treasuryId, table.operationId],
      foreignColumns: [
        serverPartyTreasuryOperation.treasuryId,
        serverPartyTreasuryOperation.id,
      ],
    }),
    unique("uq_server_party_treasury_transaction_type").on(
      table.operationId,
      table.type,
    ),
    index("idx_server_party_treasury_transaction_history").on(
      table.treasuryId,
      table.id.desc().nullsFirst(),
    ),
    check(
      "chk_server_party_treasury_transaction_balance",
      sql`${table.balanceBefore} >= 0
        AND ${table.balanceAfter} >= 0
        AND ${table.balanceBefore} + ${table.amount} = ${table.balanceAfter}`,
    ),
    check(
      "chk_server_party_treasury_transaction_amount",
      sql`CASE ${table.type}::text
          WHEN 'contribution_bank' THEN ${table.amount} > 0
          WHEN 'contribution_cash' THEN ${table.amount} > 0
          WHEN 'purchase' THEN ${table.amount} < 0 AND NULLIF(btrim(${table.purpose}), '') IS NOT NULL
          WHEN 'permission_change' THEN ${table.amount} = 0
          WHEN 'forfeit' THEN ${table.amount} < 0 AND ${table.balanceAfter} = 0
          ELSE false
        END`,
    ),
  ],
);
