import { Home, ArrowLeft, RefreshCw, AlertOctagon } from "lucide-react";
import { StatusPage } from "@/components/status-page";

export function ErrorFallback({
  error,
  onReset,
}: {
  error: Error | null;
  onReset: () => void;
}) {
  return (
    <StatusPage
      icon={AlertOctagon}
      tone="destructive"
      title="Something went wrong"
      badge="Error"
      description="This page failed to render."
      detail={error?.message}
      actions={[
        {
          icon: RefreshCw,
          label: "Retry",
          description: "Re-render the page",
          onClick: onReset,
        },
        {
          icon: ArrowLeft,
          label: "Back",
          description: "Previous page",
          onClick: () => window.history.back(),
        },
        {
          icon: Home,
          label: "Home",
          description: "Homepage",
          onClick: () => (window.location.href = "/"),
        },
      ]}
    />
  );
}
