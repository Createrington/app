import type { TreasuryStatus } from "@createrington/shared/treasury";
import { Badge, type BadgeTone } from "@/components/ui/badge";

const STATUSES: Record<TreasuryStatus, { label: string; tone: BadgeTone }> = {
  active: { label: "Active", tone: "success" },
  closing: { label: "Closing", tone: "warning" },
  archived: { label: "Archived", tone: "neutral" },
};

export function TreasuryStatusBadge({ status }: { status: TreasuryStatus }) {
  const { label, tone } = STATUSES[status];
  return <Badge tone={tone}>{label}</Badge>;
}
