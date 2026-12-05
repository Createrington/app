import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActionCard } from "@/features/admin-chat/components/action-card";
import {
  INSERT_EMBED_EVENT,
  PENDING_COMPONENTS_KEY,
  PENDING_EMBED_KEY,
  type AdminChatAction,
} from "@/features/admin-chat/actions";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

const GO_TO_PLAYERS: AdminChatAction = {
  type: "navigate",
  path: "/admin/players",
};

const RESTART_EMBED: AdminChatAction = {
  type: "insert_embed",
  embed: { title: "Restart tonight", description: "At 22:00 CET" },
};

const NEW_PLAN: AdminChatAction = {
  type: "plan_create",
  title: "Rework the economy",
  categories: ["modpack"],
};

function renderCard(
  action: AdminChatAction,
  {
    answers = {},
    storageKey = "db-1",
  }: { answers?: Answers; storageKey?: string } = {},
) {
  const navigate = vi.fn();
  const rendered = renderWith(
    <ActionCard action={action} storageKey={storageKey} navigate={navigate} />,
    { user: ADMIN, answers },
  );
  return { ...rendered, navigate };
}

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("ActionCard", () => {
  it("names the action it offers", () => {
    renderCard({ ...GO_TO_PLAYERS, label: "Open the player list" });

    expect(screen.getByText("Navigate")).toBeTruthy();
    expect(screen.getByText("Open the player list")).toBeTruthy();
  });

  it("goes to the page and can go there again", async () => {
    const { user, navigate } = renderCard(GO_TO_PLAYERS);

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(navigate).toHaveBeenCalledWith("/admin/players");
    expect(screen.getByText("Applied")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Re-apply" }));
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it("remembers a dismissed card when the chat is opened again", async () => {
    const { user, navigate } = renderCard(GO_TO_PLAYERS);

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.getByText("Dismissed")).toBeTruthy();
    cleanup();
    renderCard(GO_TO_PLAYERS);

    expect(screen.getByText("Dismissed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("says so when the element to highlight is not on the page", async () => {
    const { user } = renderCard({ type: "highlight", selector: "#missing" });

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(
      await screen.findByText("Couldn't find that element on this page"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apply" })).toBeTruthy();
  });

  it("highlights an element that is on the page", async () => {
    const target = document.createElement("section");
    target.id = "ban-table";
    document.body.append(target);
    const scrolled = vi.spyOn(target, "scrollIntoView");
    const { user } = renderCard({ type: "highlight", selector: "#ban-table" });

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(scrolled).toHaveBeenCalled();
    expect(screen.getByText("Applied")).toBeTruthy();
    target.remove();
  });

  it("treats a selector the browser cannot read as an element that is not there", async () => {
    const { user } = renderCard({ type: "highlight", selector: "[[" });

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(
      await screen.findByText("Couldn't find that element on this page"),
    ).toBeTruthy();
  });

  it("hands an embed to the embed builder by opening it", async () => {
    const { user, navigate } = renderCard(RESTART_EMBED);

    expect(screen.getByText("Restart tonight")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(navigate).toHaveBeenCalledWith("/admin/tools/embed-builder");
    expect(
      JSON.parse(sessionStorage.getItem(PENDING_EMBED_KEY) ?? "null"),
    ).toEqual({ title: "Restart tonight", description: "At 22:00 CET" });
  });

  it("drops an embed straight into the builder that is already open", async () => {
    window.history.replaceState(null, "", "/admin/tools/embed-builder");
    const received = vi.fn();
    const listener = (event: Event) =>
      received((event as CustomEvent<unknown>).detail);
    window.addEventListener(INSERT_EMBED_EVENT, listener);
    const { user, navigate } = renderCard(RESTART_EMBED);

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(received).toHaveBeenCalledWith({
      title: "Restart tonight",
      description: "At 22:00 CET",
    });
    expect(navigate).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(PENDING_EMBED_KEY)).toBeNull();
    window.removeEventListener(INSERT_EMBED_EVENT, listener);
  });

  it("hands a components message to the embed builder", async () => {
    const components = [{ type: "text" as const, content: "Season 3 is live" }];
    const { user, navigate } = renderCard({
      type: "insert_components",
      components,
    });

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(navigate).toHaveBeenCalledWith("/admin/tools/embed-builder");
    expect(
      JSON.parse(sessionStorage.getItem(PENDING_COMPONENTS_KEY) ?? "null"),
    ).toEqual(components);
  });

  it("saves a new plan and opens it, once", async () => {
    const { user, navigate, backend } = renderCard(NEW_PLAN, {
      answers: { "admin.planning.items.create": { id: 42 } },
    });

    await user.click(screen.getByRole("button", { name: "Apply" }));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/admin/planning/42"),
    );
    expect(screen.getByText("Applied")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Re-apply" })).toBeNull();
    expect(backend.inputsOf("admin.planning.items.create")).toHaveLength(1);
  });

  it("keeps a saved plan applied in a new tab", async () => {
    const { user } = renderCard(NEW_PLAN, {
      answers: { "admin.planning.items.create": { id: 42 } },
    });
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Applied");
    cleanup();
    sessionStorage.clear();

    renderCard(NEW_PLAN);

    expect(screen.getByText("Applied")).toBeTruthy();
  });

  it("shows why a plan could not be saved and lets the admin try again", async () => {
    const { user, navigate } = renderCard(NEW_PLAN, {
      answers: {
        "admin.planning.items.create": fails(
          "BAD_REQUEST",
          "Title is too long",
        ),
      },
    });

    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText("Title is too long")).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Apply" })).toHaveProperty(
        "disabled",
        false,
      ),
    );
  });
});
