import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { useEnvironmentFlags } from "@/features/admin/workshop/workshop-admin-detail/hooks/use-environment-flags";
import type { AttentionItem } from "@/features/admin/workshop/workshop-admin-detail/types";
import { deferred, fails } from "@/test/backend";
import { ADMIN, renderHookWith } from "@/test/render";

type Project = RouterOutput["admin"]["workshops"]["setProjectEnvironment"];
type SetInput = RouterInput["admin"]["workshops"]["setProjectEnvironment"];

const STAMP = "2026-11-01T12:00:00.000Z";

const JADE: AttentionItem = {
  type: "environment_unspecified",
  curseforgeProjectId: 3,
  name: "Jade",
  websiteUrl: null,
  workshopModId: null,
};

const OTHER: AttentionItem = {
  type: "duplicate_manifest_entry",
  curseforgeProjectId: 4,
  name: "Create",
  websiteUrl: null,
};

function project(input: SetInput): Project {
  return {
    id: input.curseforgeProjectId,
    classId: 6,
    slug: "jade",
    name: "Jade",
    summary: null,
    thumbnailUrl: null,
    websiteUrl: null,
    primaryAuthor: null,
    categories: {},
    screenshots: {},
    downloadCount: 1000,
    dateModified: null,
    dateReleased: null,
    allowModDistribution: true,
    isAvailable: true,
    environment: input.environment,
    environmentSource: input.environment === "unspecified" ? null : "manual",
    refreshedAt: STAMP,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function setup({
  answer = project,
  keepFlaggedIssues = false,
}: { answer?: unknown; keepFlaggedIssues?: boolean } = {}) {
  const onChanged = vi.fn(() => Promise.resolve());
  let attention: AttentionItem[] = [JADE, OTHER];
  const rendered = renderHookWith(
    () => useEnvironmentFlags({ attention, keepFlaggedIssues, onChanged }),
    {
      user: ADMIN,
      answers: { "admin.workshops.setProjectEnvironment": answer },
    },
  );
  const setAttention = (next: AttentionItem[]) => {
    attention = next;
    rendered.rerender();
  };
  return { ...rendered, onChanged, setAttention };
}

describe("useEnvironmentFlags", () => {
  it("shows the new flag right away and saves it", async () => {
    const reply = deferred<Project>();
    const { result, backend, onChanged } = setup({
      answer: () => reply.promise,
    });

    act(() => result.current.setEnvironment(3, "server"));

    expect(result.current.envDisplay.get(3)).toBe("server");
    reply.resolve(project({ curseforgeProjectId: 3, environment: "server" }));
    expect(await screen.findByText("Flagged as Server")).toBeTruthy();
    expect(backend.inputsOf("admin.workshops.setProjectEnvironment")).toEqual([
      { curseforgeProjectId: 3, environment: "server" },
    ]);
    expect(onChanged).toHaveBeenCalled();
    await waitFor(() => expect(result.current.envDisplay.size).toBe(0));
  });

  it("says when a flag is cleared", async () => {
    const { result } = setup();

    act(() => result.current.setEnvironment(3, "unspecified"));

    expect(await screen.findByText("Environment flag cleared")).toBeTruthy();
  });

  it("keeps a flagged issue on screen until the admin leaves the tab", async () => {
    const { result, setAttention } = setup({ keepFlaggedIssues: true });

    act(() => result.current.setEnvironment(3, "client"));
    await screen.findByText("Flagged as Client");
    setAttention([OTHER]);

    expect(result.current.issueItems).toEqual([OTHER, JADE]);
    expect(result.current.envDisplay.get(3)).toBe("client");

    act(() => result.current.releaseFlaggedIssues());
    expect(result.current.issueItems).toEqual([OTHER]);
  });

  it("does not hold a flagged issue outside the issues tab", async () => {
    const { result, setAttention } = setup();

    act(() => result.current.setEnvironment(3, "client"));
    await screen.findByText("Flagged as Client");
    setAttention([OTHER]);

    expect(result.current.issueItems).toEqual([OTHER]);
  });

  it("drops the optimistic flag when saving fails", async () => {
    const { result, setAttention } = setup({
      answer: fails("FORBIDDEN", "Not allowed"),
      keepFlaggedIssues: true,
    });

    act(() => result.current.setEnvironment(3, "both"));

    expect(await screen.findByText("Not allowed")).toBeTruthy();
    await waitFor(() => expect(result.current.envDisplay.size).toBe(0));
    setAttention([OTHER]);
    expect(result.current.issueItems).toEqual([OTHER]);
  });
});
