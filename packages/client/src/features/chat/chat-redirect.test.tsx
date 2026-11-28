import { Route, Routes, useParams } from "react-router";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ServerStatus } from "@createrington/shared/socket";
import { ChatRedirect } from "@/features/chat/chat-redirect";
import { renderWith } from "@/test/render";
import { fakeSocket } from "@/test/socket";

function server(serverId: number, serverSlug: string): ServerStatus {
  return {
    serverId,
    serverName: serverSlug,
    serverSlug,
    online: true,
    maintenance: false,
    scheduledMaintenance: null,
    playerCount: 0,
    maxPlayers: 50,
    lastUpdate: "2026-11-28T12:00:00.000Z",
  };
}

function Landed() {
  const { serverSlug } = useParams();
  return <p>Chat for {serverSlug}</p>;
}

function renderRedirect(options: Parameters<typeof renderWith>[1] = {}) {
  return renderWith(
    <Routes>
      <Route path="/chat" element={<ChatRedirect />} />
      <Route path="/chat/:serverSlug" element={<Landed />} />
    </Routes>,
    { path: "/chat", ...options },
  );
}

describe("ChatRedirect", () => {
  it("opens the chat of the first server", () => {
    renderRedirect({ servers: [server(3, "creative"), server(1, "survival")] });

    expect(screen.getByText("Chat for survival")).toBeTruthy();
  });

  it("says there is no server to chat on", () => {
    renderRedirect();

    expect(screen.getByText("No servers available")).toBeTruthy();
  });

  it("says chat is unavailable when the connection failed", () => {
    renderRedirect({ socket: fakeSocket({ connectionState: "error" }) });

    expect(screen.getByText("Chat is unavailable right now")).toBeTruthy();
  });
});
