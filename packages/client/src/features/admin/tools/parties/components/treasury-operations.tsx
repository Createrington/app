import { useState } from "react";
import { formatMoney } from "@createrington/shared/format";
import type {
  TreasuryOperationKind,
  TreasuryOperationOutcome,
  TreasurySource,
  TreasuryTransactionType,
} from "@createrington/shared/treasury";
import { ReceiptText } from "lucide-react";
import { CellDate, CellText } from "@/components/cell-text";
import { ChoiceField } from "@/components/choice-field";
import {
  BadgeCellSkeleton,
  type DataTableColumn,
} from "@/components/data-table";
import { PagedTable } from "@/components/paged-table";
import { PlayerLabel } from "@/components/player-label";
import { SignedMoney } from "@/components/signed-money";
import { Badge } from "@/components/ui/badge";
import { useOverlayMask } from "@/hooks/use-admin-overlay";
import { usePagedQuery } from "@/hooks/use-paged-query";
import { formatDateTime } from "@/lib/format";
import { formatDimension, tpCommand } from "@/lib/minecraft";
import { trpc, type RouterOutput } from "@/lib/trpc";
import { PartyRankBadge } from "./party-rank-badge";

type Operation =
  RouterOutput["admin"]["parties"]["treasury"]["operations"]["list"]["items"][number];
type Entry = Operation["entries"][number];
type OutcomeFilter = TreasuryOperationOutcome | "all";

const COPY = {
  empty: "The game server has not sent this Treasury a request yet.",
  noMatch: "No request matches the filter.",
  copiedTeleport: "Teleport command copied",
} as const;

const OUTCOME_FILTERS: { value: OutcomeFilter; label: string }[] = [
  { value: "all", label: "All requests" },
  { value: "applied", label: "Applied" },
  { value: "rejected", label: "Rejected" },
];

const KINDS: Record<TreasuryOperationKind, string> = {
  contribute_bank: "Bank contribution",
  deposit_cash: "Cash deposit",
  purchase: "Purchase",
  set_officer_spending: "Officer spending",
  begin_dissolution: "Disband started",
  cancel_dissolution: "Disband cancelled",
  dissolve: "Disbanded",
};

const SOURCES: Record<TreasurySource, string> = {
  block: "Treasury block",
  automation: "Conveyor",
  system: "Game server",
};

const ENTRY_TYPES: Record<TreasuryTransactionType, string> = {
  contribution_bank: "Contributed from a personal balance",
  contribution_cash: "Bills deposited",
  purchase: "Purchase",
  permission_change: "Officer spending",
  forfeit: "Forfeited on disband",
};

const DETAIL_LABEL = "text-muted-foreground";

function entryLabel(entry: Entry): string {
  if (entry.type === "permission_change" && entry.officerSpending !== null) {
    return `Officer spending turned ${entry.officerSpending ? "on" : "off"}`;
  }
  if (entry.type === "purchase" && entry.purpose) {
    return `${ENTRY_TYPES.purchase}: ${entry.purpose}`;
  }
  return ENTRY_TYPES[entry.type];
}

function moneyEntries(operation: Operation): Entry[] {
  return operation.entries.filter((entry) => entry.amount !== 0);
}

export function TreasuryOperations({ treasuryId }: { treasuryId: number }) {
  const mask = useOverlayMask();
  const [outcome, setOutcome] = useState<OutcomeFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const operations = usePagedQuery(
    { treasuryId, outcome: outcome === "all" ? undefined : outcome },
    (input) => trpc.admin.parties.treasury.operations.list.queryOptions(input),
  );

  const columns: DataTableColumn<Operation>[] = [
    {
      key: "date",
      header: "Date",
      width: 115,
      render: (operation) => <CellDate value={operation.createdAt} />,
    },
    {
      key: "request",
      header: "Request",
      minWidth: 200,
      render: (operation) => (
        <CellText value={KINDS[operation.kind]} className="font-medium" />
      ),
    },
    {
      key: "by",
      header: "By",
      minWidth: 200,
      render: (operation) =>
        operation.actorUuid ? (
          <PlayerLabel
            uuid={operation.actorUuid}
            name={operation.actorName ?? operation.actorUuid}
          />
        ) : (
          <CellText
            value={SOURCES[operation.source]}
            className="text-sm text-muted-foreground"
          />
        ),
    },
    {
      key: "amount",
      header: "Amount",
      width: 130,
      align: "right",
      render: (operation) => {
        const entries = moneyEntries(operation);
        return entries.length === 0 ? null : (
          <div className="flex flex-col items-end">
            {entries.map((entry) => (
              <SignedMoney key={entry.id} amount={entry.amount} />
            ))}
          </div>
        );
      },
    },
    {
      key: "balance",
      header: "Balance",
      width: 130,
      align: "right",
      cellClassName: "font-mono text-sm text-muted-foreground tabular-nums",
      render: (operation) => {
        const entries = moneyEntries(operation);
        const last = entries[entries.length - 1];
        return last && <span {...mask}>{formatMoney(last.balanceAfter)}</span>;
      },
    },
    {
      key: "result",
      header: "Result",
      width: 110,
      skeleton: () => <BadgeCellSkeleton />,
      render: (operation) =>
        operation.failure ? (
          <Badge tone="danger">Rejected</Badge>
        ) : (
          <Badge tone="success">Applied</Badge>
        ),
    },
  ];

  return (
    <>
      <ChoiceField
        value={outcome}
        onChange={setOutcome}
        options={OUTCOME_FILTERS}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PagedTable
          paged={operations}
          empty={{
            icon: ReceiptText,
            message: outcome === "all" ? COPY.empty : COPY.noMatch,
          }}
          itemLabel="request"
          columns={columns}
          rowKey={(operation) => operation.id}
          onRowClick={(operation) =>
            setExpandedId((prev) =>
              prev === operation.id ? null : operation.id,
            )
          }
          expandedKey={expandedId}
          renderExpanded={(operation) => <Receipt operation={operation} />}
        />
      </div>
    </>
  );
}

function Receipt({ operation }: { operation: Operation }) {
  const mask = useOverlayMask();
  const { block } = operation;

  return (
    <div className="flex flex-col gap-3 text-sm">
      {operation.failure && (
        <p className="text-destructive">
          {operation.failure.message}
          {operation.failure.code && ` (${operation.failure.code})`}
        </p>
      )}

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5">
        <dt className={DETAIL_LABEL}>Sent</dt>
        <dd>{formatDateTime(operation.createdAt)}</dd>

        <dt className={DETAIL_LABEL}>Through</dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-x-2">
          {SOURCES[operation.source]}
          {block && (
            <CellText
              copy
              value={tpCommand(block.dimension, block.x, block.y, block.z)}
              display={`${formatDimension(block.dimension)} at ${block.x} ${block.y} ${block.z}`}
              className="text-muted-foreground"
            />
          )}
        </dd>

        {operation.actorRank && (
          <>
            <dt className={DETAIL_LABEL}>Rank</dt>
            <dd>
              <PartyRankBadge rank={operation.actorRank} />
            </dd>
          </>
        )}

        <dt className={DETAIL_LABEL}>Answer</dt>
        <dd className="tabular-nums">HTTP {operation.statusCode}</dd>

        <dt className={DETAIL_LABEL}>Operation</dt>
        <dd className="min-w-0">
          <CellText copy value={operation.id} className="font-mono text-xs" />
        </dd>
      </dl>

      {operation.entries.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border bg-card">
          {operation.entries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 px-3 py-2">
              <p className="min-w-0 flex-1 truncate">{entryLabel(entry)}</p>
              {entry.amount !== 0 && (
                <div className="flex flex-col items-end">
                  <SignedMoney amount={entry.amount} />
                  <span
                    {...mask}
                    className="font-mono text-xs text-muted-foreground tabular-nums"
                  >
                    {formatMoney(entry.balanceBefore)} to{" "}
                    {formatMoney(entry.balanceAfter)}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
