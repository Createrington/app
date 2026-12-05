import { Suspense, type ReactNode } from "react";
import { useAuth } from "@/contexts/auth";
import { AdminChatProvider } from "@/contexts/admin-chat/admin-chat-provider";
import { ErrorBoundary } from "@/components/error-boundary";
import { lazyNamed } from "@/lib/lazy";

const AdminChat = lazyNamed(
  () => import("@/features/admin-chat/admin-chat"),
  "AdminChat",
);

function AdminChatGate() {
  const { user } = useAuth();
  if (!user?.isAdmin) return null;
  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <AdminChat />
      </Suspense>
    </ErrorBoundary>
  );
}

export function AdminChatBoundary({ children }: { children: ReactNode }) {
  return (
    <AdminChatProvider>
      {children}
      <AdminChatGate />
    </AdminChatProvider>
  );
}
