import { formatMoney } from "@createrington/shared/format";
import { useOverlayMask } from "@/hooks/use-admin-overlay";
import { cn } from "@/lib/utils";

export function SignedMoney({
  amount,
  className,
}: {
  amount: number;
  className?: string;
}) {
  const mask = useOverlayMask();
  const isPositive = amount >= 0;

  return (
    <span
      {...mask}
      className={cn(
        "font-mono text-sm font-medium tabular-nums",
        isPositive ? "text-emerald-400" : "text-destructive",
        className,
      )}
    >
      {isPositive ? "+" : "-"}
      {formatMoney(Math.abs(amount))}
    </span>
  );
}
