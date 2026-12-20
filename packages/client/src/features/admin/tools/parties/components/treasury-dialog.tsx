import { useMemo, useState } from "react";
import { formatMoney } from "@createrington/shared/format";
import { Landmark } from "lucide-react";
import { CellText } from "@/components/cell-text";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/query-states";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOverlayMask } from "@/hooks/use-admin-overlay";
import { trpc, type RouterOutput } from "@/lib/trpc";
import { TreasuryOperations } from "./treasury-operations";
import { TreasuryStatusBadge } from "./treasury-status-badge";
import { useQuery } from "@tanstack/react-query";

export type Treasury =
  RouterOutput["admin"]["parties"]["treasury"]["list"][number];

const COPY = {
  title: "Treasuries",
  description:
    "The shared account of each party, and every request the game server sent to it with the answer it got. Click a request to see its receipt.",
  account: "Treasury",
  loading: "Loading treasuries...",
  empty: "No party has used its Treasury yet.",
  notSynced: "This party was not in the last party sync.",
} as const;

const FACT_LABEL =
  "text-xs font-semibold uppercase tracking-wider text-muted-foreground";

function byOpenThenName(a: Treasury, b: Treasury): number {
  return (
    Number(a.status === "archived") - Number(b.status === "archived") ||
    a.name.localeCompare(b.name) ||
    a.id - b.id
  );
}

function accountLabel(treasury: Treasury): string {
  return treasury.status === "archived"
    ? `${treasury.name} (archived)`
    : treasury.name;
}

export function TreasuryDialog({
  open,
  onOpenChange,
  serverId,
  initialTeamId,
  syncedTeamIds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serverId: number;
  initialTeamId: string | null;
  syncedTeamIds: ReadonlySet<string> | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88dvh] flex-col gap-4 sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{COPY.title}</DialogTitle>
          <DialogDescription>{COPY.description}</DialogDescription>
        </DialogHeader>
        <TreasuryBrowser
          key={initialTeamId ?? "all"}
          serverId={serverId}
          initialTeamId={initialTeamId}
          syncedTeamIds={syncedTeamIds}
        />
      </DialogContent>
    </Dialog>
  );
}

function TreasuryBrowser({
  serverId,
  initialTeamId,
  syncedTeamIds,
}: {
  serverId: number;
  initialTeamId: string | null;
  syncedTeamIds: ReadonlySet<string> | null;
}) {
  const mask = useOverlayMask();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const query = useQuery(
    trpc.admin.parties.treasury.list.queryOptions({ serverId }),
  );
  const treasuries = useMemo(
    () => [...(query.data ?? [])].sort(byOpenThenName),
    [query.data],
  );

  if (query.isLoading) {
    return <LoadingState size="small" text={COPY.loading} className="p-0" />;
  }

  if (query.isError) {
    return (
      <ErrorState
        message={`Failed to load the treasuries: ${query.error.message}`}
        onRetry={() => query.refetch()}
        compact
      />
    );
  }

  const selected =
    treasuries.find((treasury) => treasury.id === selectedId) ??
    treasuries.find((treasury) => treasury.teamId === initialTeamId) ??
    treasuries[0];

  if (!selected) {
    return <EmptyState icon={Landmark} message={COPY.empty} />;
  }

  const notSynced =
    selected.status !== "archived" &&
    syncedTeamIds !== null &&
    !syncedTeamIds.has(selected.teamId);

  return (
    <>
      <div className="flex flex-col gap-3">
        <Select
          value={String(selected.id)}
          onValueChange={(value) => setSelectedId(Number(value))}
        >
          <SelectTrigger aria-label={COPY.account} className="w-full sm:w-72">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {treasuries.map((treasury) => (
              <SelectItem key={treasury.id} value={String(treasury.id)}>
                {accountLabel(treasury)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
          <div>
            <dt className={FACT_LABEL}>Balance</dt>
            <dd {...mask} className="font-mono font-medium tabular-nums">
              {formatMoney(selected.balance)}
            </dd>
          </div>
          <div>
            <dt className={FACT_LABEL}>Status</dt>
            <dd>
              <TreasuryStatusBadge status={selected.status} />
            </dd>
          </div>
          <div>
            <dt className={FACT_LABEL}>Officer spending</dt>
            <dd>{selected.officerSpending ? "On" : "Off"}</dd>
          </div>
          <div>
            <dt className={FACT_LABEL}>Revision</dt>
            <dd className="tabular-nums">{selected.revision}</dd>
          </div>
          <div>
            <dt className={FACT_LABEL}>Opened</dt>
            <dd>{new Date(selected.createdAt).toLocaleDateString()}</dd>
          </div>
          {selected.archivedAt && (
            <div>
              <dt className={FACT_LABEL}>Archived</dt>
              <dd>{new Date(selected.archivedAt).toLocaleDateString()}</dd>
            </div>
          )}
          <div className="min-w-0">
            <dt className={FACT_LABEL}>Team id</dt>
            <dd className="min-w-0">
              <CellText
                copy
                value={selected.teamId}
                className="font-mono text-xs"
              />
            </dd>
          </div>
        </dl>

        {notSynced && (
          <p className="text-xs text-tone-warning">{COPY.notSynced}</p>
        )}
      </div>

      <TreasuryOperations key={selected.id} treasuryId={selected.id} />
    </>
  );
}
