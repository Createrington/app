import { useEffect, useState, type ReactNode } from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminChatBoundary } from "@/components/admin-chat-boundary";
import { useAuth } from "@/contexts/auth";
import { AuthContext } from "@/contexts/auth/context";
import type { User } from "@/contexts/auth/types";
import type { RouterOutput } from "@/lib/trpc";
import { ADMIN, PLAYER, renderWith } from "@/test/render";

const NO_SESSION: RouterOutput["admin"]["chat"]["sessions"]["current"] = {
  id: null,
  active: false,
  model: null,
};

const ASSISTANT_ON = {
  "admin.chat.enabled": true,
  "admin.chat.sessions.current": NO_SESSION,
};

function SilentRefresh({
  resolvesTo,
  children,
}: {
  resolvesTo: User;
  children: ReactNode;
}) {
  const auth = useAuth();
  const [user, setUser] = useState<User | null>(null);
  return (
    <AuthContext.Provider value={{ ...auth, user }}>
      <button onClick={() => setUser(resolvesTo)}>Finish refresh</button>
      {children}
    </AuthContext.Provider>
  );
}

function Page({ onMount }: { onMount: () => void }) {
  useEffect(onMount, [onMount]);
  return <input aria-label="Draft" />;
}

function renderApp(resolvesTo: User, onMount: () => void) {
  localStorage.setItem("admin-chat:bubble-visible", "1");
  return renderWith(
    <SilentRefresh resolvesTo={resolvesTo}>
      <AdminChatBoundary>
        <Page onMount={onMount} />
      </AdminChatBoundary>
    </SilentRefresh>,
    { answers: ASSISTANT_ON },
  );
}

describe("AdminChatBoundary", () => {
  it("keeps the page and what was typed when the visitor turns out to be an admin", async () => {
    const onMount = vi.fn();
    const { user } = renderApp(ADMIN, onMount);
    await user.type(screen.getByLabelText("Draft"), "half a sentence");

    await user.click(screen.getByRole("button", { name: "Finish refresh" }));

    expect(
      await screen.findByRole("button", { name: "Open assistant" }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Draft")).toHaveProperty(
      "value",
      "half a sentence",
    );
    expect(onMount).toHaveBeenCalledTimes(1);
  });

  it("shows a player no assistant and asks the server nothing", async () => {
    const onMount = vi.fn();
    const { user, backend } = renderApp(PLAYER, onMount);

    await user.click(screen.getByRole("button", { name: "Finish refresh" }));

    expect(screen.queryByRole("button", { name: "Open assistant" })).toBeNull();
    expect(backend.routes()).toEqual([]);
    expect(onMount).toHaveBeenCalledTimes(1);
  });
});
