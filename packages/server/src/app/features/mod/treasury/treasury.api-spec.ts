import {
  defineApiSpec,
  type FieldSpec,
  type RecordSpec,
} from "@/app/features/mod/shared/api-spec";

const SERVER_ID: FieldSpec = {
  name: "serverId",
  type: "int",
  nullable: true,
  description:
    "Server identifier; when sent it must match the server derived from the caller IP",
};

const TEAM_ID: FieldSpec = {
  name: "teamId",
  type: "string",
  description: "FTB Teams party UUID, as core reports it live",
};

const OPERATION_FIELDS: FieldSpec[] = [
  {
    name: "operationId",
    type: "string",
    description:
      "Random UUID generated once per confirmed action and persisted before sending. Resend the same request with the same id after a timeout or restart: the stored answer comes back and nothing changes twice. The same id with a different team, player, block or body is rejected with 409 OPERATION_MISMATCH and changes nothing; a block that moved since it sent the request reads the receipt instead. The team name and the rank may differ on a resend. A rejection is stored as the answer too, so trying again after one needs a new id.",
  },
  TEAM_ID,
  {
    name: "teamName",
    type: "string",
    description:
      "Current party display name, 1 to 255 characters; stored so a closed account stays readable",
  },
  SERVER_ID,
];

const RANK: FieldSpec = {
  name: "rank",
  type: "string",
  description:
    'FTB Teams rank of the acting player at this moment, read from the live team manager: "owner", "officer" or "member". The app records it and does not check it against its own party snapshot. Do not send requests for invited players, allies or outsiders.',
};

const BLOCK: FieldSpec = {
  name: "block",
  description: "The placed Treasury block the request came through",
  type: {
    type: "object",
    name: "TreasuryBlockData",
    fields: [
      {
        name: "id",
        type: "string",
        nullable: true,
        description:
          "UUID of the placed block instance, for the audit trail only; never an authorization",
      },
      {
        name: "dimension",
        type: "string",
        description: 'Dimension id, for example "minecraft:overworld"',
      },
      { name: "x", type: "int" },
      { name: "y", type: "int" },
      { name: "z", type: "int" },
    ],
  },
};

const AMOUNT: FieldSpec = {
  name: "amount",
  type: "double",
  description:
    "Positive amount in whole thousandths, at most 1,000,000,000,000. Nothing is rounded: send the double nearest to the intended value (build it from an integer count of thousandths, not from a running sum of doubles). Any other value, such as 1.00001, 0.0009 or 0.1 + 0.2 as computed, is rejected with 400",
};

const STATE_FIELDS: FieldSpec[] = [
  TEAM_ID,
  {
    name: "balance",
    type: "double",
    description: "Money the team holds",
  },
  {
    name: "officerSpending",
    type: "boolean",
    description: "Whether the owner lets officers buy with Treasury money",
  },
  {
    name: "status",
    type: "string",
    description:
      '"active", "closing" (a disband is confirmed, nothing new is accepted) or "archived" (closed for good)',
  },
  {
    name: "revision",
    type: "int",
    description:
      "Moves on every permission and lifecycle change; a purchase confirmed against an older revision is rejected",
  },
];

const STATE: FieldSpec = {
  name: "treasury",
  description: "The account right after this operation",
  type: { type: "object", name: "TreasuryStateData", fields: STATE_FIELDS },
};

const CHANGE_RESPONSE_FIELDS: FieldSpec[] = [STATE];

const DISSOLUTION_REQUEST_FIELDS: FieldSpec[] = [
  ...OPERATION_FIELDS,
  {
    name: "actorUuid",
    type: "string",
    nullable: true,
    description:
      "Minecraft UUID of the player whose action core is relaying (the owner who confirmed the disband), null when core acts on its own",
  },
  {
    name: "actorRank",
    type: "string",
    nullable: true,
    description:
      "FTB Teams rank of that player; sent together with actorUuid or not at all",
  },
];

function dissolutionRequest(name: string): RecordSpec {
  return { name, fields: DISSOLUTION_REQUEST_FIELDS };
}

const PLAYER_AUTH =
  "Server IP + Mod JWT signed for the acting player (uuid claim)";

const SERVER_AUTH =
  "Server IP + Mod JWT signed without a player; a token that carries a uuid claim is rejected with 403";

const REJECTIONS =
  "Rejected with 409 TREASURY_CLOSING while a disband is pending and 409 TREASURY_ARCHIVED once the account is closed.";

export default defineApiSpec({
  name: "Treasury",
  prefix: "/api/treasury",
  description:
    "Team Treasury: the shared money account of an FTB Teams party. Accounts are keyed by server and party UUID and created on first use. Team id, team name and the actor's rank are taken as the game server sends them, so every request must be built from the live team manager. Reads take either kind of token; each write names the one it needs. Errors carry a machine-readable code next to the message.",
  auth: "Server IP + Mod JWT",
  mod: true,
  enveloped: true,
  endpoints: [
    {
      method: "GET",
      path: "/",
      name: "Treasury",
      description:
        "Current state of a party's account. A party that never used its Treasury reads as an empty active account.",
      query: [TEAM_ID, SERVER_ID],
      response: { name: "TreasuryResponse", fields: STATE_FIELDS },
    },
    {
      method: "GET",
      path: "/history",
      name: "TreasuryHistory",
      description:
        "History of a party's account, newest first: contributions, purchases, permission changes and the forfeit written when the account is archived. Pages continue from an entry, not from a page number: send the nextBeforeId of the previous answer as beforeId. Entries posted while someone reads (a conveyor feeding the Treasury) never shift or repeat a page.",
      query: [
        TEAM_ID,
        SERVER_ID,
        {
          name: "beforeId",
          type: "int",
          nullable: true,
          description:
            "Return only entries older than the entry with this id; omit for the newest entries",
        },
        {
          name: "limit",
          type: "int",
          nullable: true,
          description: "Entries per page (default: 10, max: 20)",
        },
      ],
      response: {
        name: "TreasuryHistoryResponse",
        fields: [
          {
            name: "entries",
            type: {
              type: "array",
              items: {
                type: "object",
                name: "TreasuryHistoryEntry",
                fields: [
                  { name: "id", type: "int" },
                  {
                    name: "operationId",
                    type: "string",
                    description: "Operation that wrote the entry",
                  },
                  {
                    name: "type",
                    type: "string",
                    description:
                      '"contribution_bank", "contribution_cash", "purchase", "permission_change" or "forfeit"',
                  },
                  {
                    name: "amount",
                    type: "double",
                    description:
                      "Signed amount: positive for money in, negative for money out, 0 for a permission change",
                  },
                  { name: "balanceBefore", type: "double" },
                  { name: "balanceAfter", type: "double" },
                  {
                    name: "purpose",
                    type: "string",
                    nullable: true,
                    description: "What a purchase bought, null otherwise",
                  },
                  {
                    name: "officerSpending",
                    type: "boolean",
                    nullable: true,
                    description:
                      "The new setting on a permission change, null otherwise",
                  },
                  {
                    name: "source",
                    type: "string",
                    description:
                      '"block" (a player at a Treasury block), "automation" (bills from a conveyor) or "system" (core)',
                  },
                  {
                    name: "actorUuid",
                    type: "string",
                    nullable: true,
                    description:
                      "Acting player, null for automation and for core acting on its own",
                  },
                  {
                    name: "actorName",
                    type: "string",
                    nullable: true,
                    description:
                      "Minecraft username of the acting player, null when there is none or the app does not know them",
                  },
                  { name: "actorRank", type: "string", nullable: true },
                  {
                    name: "createdAt",
                    type: "string",
                    description: "ISO 8601 timestamp",
                  },
                ],
              },
            },
          },
          {
            name: "hasMore",
            type: "boolean",
            description: "Whether older entries exist",
          },
          {
            name: "nextBeforeId",
            type: "int",
            nullable: true,
            description:
              "The beforeId that continues after this page, null when hasMore is false",
          },
        ],
      },
    },
    {
      method: "GET",
      path: "/operation",
      name: "TreasuryOperation",
      description:
        "Receipt of an operation: its stored answer and the history entries it wrote. 404 OPERATION_NOT_FOUND means no operation with that id has committed for the party yet; a request still in flight can commit afterwards, so resend it with the same id instead of treating 404 as final.",
      query: [
        TEAM_ID,
        {
          name: "operationId",
          type: "string",
          description: "The operation id the request was sent with",
        },
        SERVER_ID,
      ],
      response: {
        name: "TreasuryOperationResponse",
        fields: [
          { name: "operationId", type: "string" },
          {
            name: "kind",
            type: "string",
            description:
              '"contribute_bank", "deposit_cash", "purchase", "set_officer_spending", "begin_dissolution", "cancel_dissolution" or "dissolve"',
          },
          {
            name: "succeeded",
            type: "boolean",
            description:
              "false when the operation was rejected and changed nothing",
          },
          {
            name: "statusCode",
            type: "int",
            description: "HTTP status the operation was answered with",
          },
          {
            name: "code",
            type: "string",
            nullable: true,
            description: "Error code of a rejected operation",
          },
          { name: "failureMessage", type: "string", nullable: true },
          {
            name: "failurePlayerMessage",
            type: "string",
            nullable: true,
            description: "Player-facing reason of a rejected operation",
          },
          {
            name: "entries",
            description: "History entries the operation wrote, in order",
            type: {
              type: "array",
              items: {
                type: "object",
                name: "TreasuryOperationEntry",
                fields: [
                  { name: "type", type: "string" },
                  { name: "amount", type: "double" },
                  { name: "balanceAfter", type: "double" },
                ],
              },
            },
          },
          {
            name: "createdAt",
            type: "string",
            description: "ISO 8601 timestamp",
          },
        ],
      },
    },
    {
      method: "GET",
      path: "/accounts",
      name: "TreasuryAccounts",
      auth: SERVER_AUTH,
      description:
        "Every account of the server that is not archived. Core compares it with the live team manager after a restart and completes the dissolution of accounts whose party no longer exists. An account is never closed because a party is missing from a sync.",
      query: [SERVER_ID],
      response: {
        name: "TreasuryAccount",
        isArray: true,
        fields: [
          ...STATE_FIELDS,
          {
            name: "name",
            type: "string",
            description: "Last party name the game server reported",
          },
        ],
      },
    },
    {
      method: "POST",
      path: "/contribute",
      name: "TreasuryContribute",
      auth: PLAYER_AUTH,
      description: `Moves money from the authenticated player's own balance into the team's account. Both balances and both ledgers change in one transaction. Rejected with 400 INSUFFICIENT_FUNDS when the player cannot cover the amount and 400 TREASURY_FULL when the account cannot hold it. ${REJECTIONS}`,
      request: {
        name: "TreasuryContributeRequest",
        fields: [...OPERATION_FIELDS, RANK, BLOCK, AMOUNT],
      },
      response: {
        name: "TreasuryContributeResponse",
        fields: [
          { name: "amount", type: "double", description: "Amount moved" },
          {
            name: "playerBalance",
            type: "double",
            description: "The player's own balance after the contribution",
          },
          STATE,
        ],
      },
    },
    {
      method: "POST",
      path: "/deposit-cash",
      name: "TreasuryDepositCash",
      auth: PLAYER_AUTH,
      description: `Credits physical bills the authenticated player put into a Treasury block. Persist the accepted bills and the operation id before sending, and settle an uncertain outcome by resending or by the receipt before returning or keeping the bills. Rejected with 400 TREASURY_FULL when the account cannot hold the amount. ${REJECTIONS}`,
      request: {
        name: "TreasuryDepositCashRequest",
        fields: [...OPERATION_FIELDS, RANK, BLOCK, AMOUNT],
      },
      response: {
        name: "TreasuryDepositCashResponse",
        fields: [
          { name: "amount", type: "double", description: "Amount credited" },
          STATE,
        ],
      },
    },
    {
      method: "POST",
      path: "/deposit-automated",
      name: "TreasuryDepositAutomated",
      auth: SERVER_AUTH,
      description: `Credits a batch of bills that reached a Treasury block from a hopper, chute or funnel. No player is recorded: the block is the source. Batch bills instead of calling per item. Rejected with 400 TREASURY_FULL when the account cannot hold the amount. ${REJECTIONS}`,
      request: {
        name: "TreasuryDepositAutomatedRequest",
        fields: [...OPERATION_FIELDS, BLOCK, AMOUNT],
      },
      response: {
        name: "TreasuryDepositAutomatedResponse",
        fields: [
          { name: "amount", type: "double", description: "Amount credited" },
          STATE,
        ],
      },
    },
    {
      method: "POST",
      path: "/officer-spending",
      name: "TreasuryOfficerSpending",
      auth: PLAYER_AUTH,
      description: `Turns officer buying on or off. Rejected with 403 TREASURY_OWNER_ONLY unless rank is "owner". A real change is written to the history and moves the revision; sending the current value changes nothing. ${REJECTIONS}`,
      request: {
        name: "TreasuryOfficerSpendingRequest",
        fields: [
          ...OPERATION_FIELDS,
          RANK,
          BLOCK,
          {
            name: "enabled",
            type: "boolean",
            description: "Whether officers may buy with Treasury money",
          },
        ],
      },
      response: {
        name: "TreasuryOfficerSpendingResponse",
        fields: CHANGE_RESPONSE_FIELDS,
      },
    },
    {
      method: "POST",
      path: "/dissolution/begin",
      name: "TreasuryDissolutionBegin",
      auth: SERVER_AUTH,
      description:
        "Marks an active account as closing once the owner has confirmed a disband and before the party is deleted. From then on contributions, deposits and permission changes are rejected with 409 TREASURY_CLOSING. Rejected with 409 TREASURY_CLOSING when the account is already closing and 409 TREASURY_ARCHIVED when it is closed.",
      request: dissolutionRequest("TreasuryDissolutionBeginRequest"),
      response: {
        name: "TreasuryDissolutionBeginResponse",
        fields: CHANGE_RESPONSE_FIELDS,
      },
    },
    {
      method: "POST",
      path: "/dissolution/cancel",
      name: "TreasuryDissolutionCancel",
      auth: SERVER_AUTH,
      description:
        "Returns a closing account to active when the disband did not go through. Rejected with 409 TREASURY_NOT_CLOSING in any other state.",
      request: dissolutionRequest("TreasuryDissolutionCancelRequest"),
      response: {
        name: "TreasuryDissolutionCancelResponse",
        fields: CHANGE_RESPONSE_FIELDS,
      },
    },
    {
      method: "POST",
      path: "/dissolution/complete",
      name: "TreasuryDissolutionComplete",
      auth: SERVER_AUTH,
      description:
        "Archives the account of a deleted party for good, from the closing state or straight from active (a disband core only learns about after a restart). Whatever the account still holds is forfeited: it is written to the history and leaves circulation, nobody is paid out. Every later write is rejected with 409 TREASURY_ARCHIVED.",
      request: dissolutionRequest("TreasuryDissolutionCompleteRequest"),
      response: {
        name: "TreasuryDissolutionCompleteResponse",
        fields: [
          {
            name: "forfeited",
            type: "double",
            description: "Money the account held when it was archived",
          },
          STATE,
        ],
      },
    },
  ],
});
