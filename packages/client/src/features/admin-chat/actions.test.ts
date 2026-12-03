import { describe, expect, it } from "vitest";
import {
  coerceAction,
  describeAction,
  parseActionsFromMessage,
} from "@/features/admin-chat/actions";

describe("coerceAction", () => {
  it("nests a flattened embed under embed without touching the input", () => {
    const raw = {
      type: "insert_embed",
      title: "Restart",
      color: 0xff0000,
      label: "Restart notice",
    };
    const snapshot = structuredClone(raw);

    expect(coerceAction(raw)).toEqual({
      type: "insert_embed",
      embed: { title: "Restart", color: 0xff0000 },
      label: "Restart notice",
    });
    expect(raw).toEqual(snapshot);
  });

  it("returns the same result when called twice on the same payload", () => {
    const raw = { type: "insert_embed", description: "Hello" };

    expect(coerceAction(raw)).toEqual(coerceAction(raw));
  });

  it("keeps an embed that is already nested", () => {
    expect(
      coerceAction({ type: "insert_embed", embed: { title: "Nested" } }),
    ).toEqual({ type: "insert_embed", embed: { title: "Nested" } });
  });

  it("rejects payloads that are missing their required field", () => {
    expect(coerceAction({ type: "insert_embed" })).toBeNull();
    expect(coerceAction({ type: "highlight", selector: "" })).toBeNull();
    expect(coerceAction({ type: "navigate", path: "admin" })).toBeNull();
    expect(
      coerceAction({ type: "insert_components", components: [] }),
    ).toBeNull();
    expect(coerceAction({ type: "unknown" })).toBeNull();
    expect(coerceAction(null)).toBeNull();
  });

  it("rejects an embed written in Discord's own shape", () => {
    expect(
      coerceAction({
        type: "insert_embed",
        embed: { title: "Event", author: { name: "Steve" } },
      }),
    ).toBeNull();
    expect(
      coerceAction({
        type: "insert_embed",
        title: "Event",
        fields: [{ name: "When" }],
      }),
    ).toBeNull();
  });

  it("rejects components the previews could not draw", () => {
    expect(
      coerceAction({
        type: "insert_components",
        components: [{ type: "container" }],
      }),
    ).toBeNull();
    expect(
      coerceAction({
        type: "insert_components",
        components: [{ type: "media_gallery" }],
      }),
    ).toBeNull();
    expect(
      coerceAction({
        type: "insert_components",
        components: [
          { type: "section", components: [{ type: "text", content: "Hi" }] },
        ],
      }),
    ).toBeNull();
  });

  it("keeps how long a highlight lasts only when it is a number", () => {
    expect(
      coerceAction({ type: "highlight", selector: "#bans", ttlMs: 5000 }),
    ).toEqual({ type: "highlight", selector: "#bans", ttlMs: 5000 });
    expect(
      coerceAction({ type: "highlight", selector: "#bans", ttlMs: "5s" }),
    ).toEqual({ type: "highlight", selector: "#bans" });
  });

  it("keeps a new plan with its title, categories and body", () => {
    expect(
      coerceAction({
        type: "plan_create",
        title: "Rework the economy",
        body: "## Why\nMoney has no use.",
        categories: ["modpack", "website"],
        subcategoryIds: [4, 9],
        label: "Economy plan",
      }),
    ).toEqual({
      type: "plan_create",
      title: "Rework the economy",
      body: "## Why\nMoney has no use.",
      categories: ["modpack", "website"],
      subcategoryIds: [4, 9],
      label: "Economy plan",
    });
  });

  it("rejects a new plan without a title, without a category or with an unknown one", () => {
    expect(
      coerceAction({ type: "plan_create", categories: ["modpack"] }),
    ).toBeNull();
    expect(
      coerceAction({
        type: "plan_create",
        title: "  ",
        categories: ["modpack"],
      }),
    ).toBeNull();
    expect(
      coerceAction({
        type: "plan_create",
        title: "Plan",
        categories: ["modpack", "lore"],
      }),
    ).toBeNull();
    expect(
      coerceAction({ type: "plan_create", title: "Plan", categories: [] }),
    ).toBeNull();
    expect(coerceAction({ type: "plan_create", title: "Plan" })).toBeNull();
  });

  it("keeps only the fields a plan edit names", () => {
    expect(
      coerceAction({ type: "plan_update", id: 12, status: "approved" }),
    ).toEqual({ type: "plan_update", id: 12, status: "approved" });
    expect(
      coerceAction({ type: "plan_update", id: 12, subcategoryIds: [] }),
    ).toEqual({ type: "plan_update", id: 12, subcategoryIds: [] });
  });

  it("rejects a plan edit that changes nothing or is malformed", () => {
    expect(coerceAction({ type: "plan_update", id: 12 })).toBeNull();
    expect(
      coerceAction({ type: "plan_update", id: 12, label: "Nothing" }),
    ).toBeNull();
    expect(coerceAction({ type: "plan_update", body: "No id" })).toBeNull();
    expect(
      coerceAction({ type: "plan_update", id: "12", body: "Text" }),
    ).toBeNull();
    expect(
      coerceAction({ type: "plan_update", id: 12, status: "done" }),
    ).toBeNull();
    expect(
      coerceAction({ type: "plan_update", id: 12, subcategoryIds: [1.5] }),
    ).toBeNull();
    expect(
      coerceAction({ type: "plan_update", id: 12, subcategoryIds: 4 }),
    ).toBeNull();
  });
});

describe("parseActionsFromMessage", () => {
  it("lifts a valid action fence out of the message", () => {
    const raw =
      'Here you go\n```action\n{"type":"navigate","path":"/admin"}\n```';

    expect(parseActionsFromMessage(raw)).toEqual({
      content: "Here you go",
      actions: [{ type: "navigate", path: "/admin" }],
    });
  });
});

describe("parseActionsFromMessage more cases", () => {
  it("lifts a json fence that holds a valid action", () => {
    expect(
      parseActionsFromMessage(
        'Done.\n```json\n{"type":"highlight","selector":"#bans"}\n```',
      ),
    ).toEqual({
      content: "Done.",
      actions: [{ type: "highlight", selector: "#bans" }],
    });
  });

  it("leaves a json fence that is not an action in the text", () => {
    const raw = 'The row:\n```json\n{"id":4,"name":"Steve"}\n```';

    expect(parseActionsFromMessage(raw)).toEqual({ content: raw, actions: [] });
  });

  it("keeps an action fence it cannot read so the admin still sees it", () => {
    const raw = "Try this:\n```action\n{broken\n```";

    expect(parseActionsFromMessage(raw)).toEqual({ content: raw, actions: [] });
  });

  it("lifts several actions in the order they appear", () => {
    const raw = [
      "```action",
      '{"type":"navigate","path":"/admin/bans"}',
      "```",
      "and",
      "```action",
      '{"type":"navigate","path":"/admin/players"}',
      "```",
    ].join("\n");

    expect(parseActionsFromMessage(raw)).toEqual({
      content: "and",
      actions: [
        { type: "navigate", path: "/admin/bans" },
        { type: "navigate", path: "/admin/players" },
      ],
    });
  });
});

describe("describeAction", () => {
  it("prefers the label the assistant gave", () => {
    expect(
      describeAction({ type: "navigate", path: "/admin", label: "Go home" }),
    ).toBe("Go home");
  });

  it("describes each kind of action when there is no label", () => {
    expect(describeAction({ type: "highlight", selector: "#bans" })).toBe(
      "Highlight #bans",
    );
    expect(describeAction({ type: "navigate", path: "/admin/bans" })).toBe(
      "Go to /admin/bans",
    );
    expect(
      describeAction({
        type: "insert_components",
        components: [
          { type: "text", content: "One" },
          { type: "text", content: "Two" },
        ],
      }),
    ).toBe("Insert components message (2 components)");
    expect(
      describeAction({
        type: "plan_create",
        title: "Rework the economy",
        categories: ["modpack"],
      }),
    ).toBe("New plan: Rework the economy");
    expect(
      describeAction({ type: "plan_update", id: 12, status: "open" }),
    ).toBe("Edit plan #12");
    expect(
      describeAction({ type: "insert_embed", embed: { title: "Restart" } }),
    ).toBe("Insert embed: Restart");
    expect(
      describeAction({ type: "insert_embed", embed: { description: "Hi" } }),
    ).toBe("Insert embed: untitled");
  });
});
