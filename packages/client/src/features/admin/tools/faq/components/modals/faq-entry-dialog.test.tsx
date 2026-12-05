import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FaqEntryDialog } from "@/features/admin/tools/faq/components/modals/faq-entry-dialog";
import type { RouterInput, RouterOutput } from "@/lib/trpc";
import { fails, type Answers } from "@/test/backend";
import { ADMIN, renderWith } from "@/test/render";

type Entry = RouterOutput["admin"]["faq"]["list"]["items"][number];

const ENTRY: Entry = {
  id: 4,
  matchMode: "keywords",
  pattern: "register, sign up",
  title: "How to Register",
  response: "Run /register in Discord.",
  enabled: true,
  priority: 10,
  createdAt: "2026-10-01T10:00:00.000Z",
  updatedAt: "2026-10-01T10:00:00.000Z",
};

function renderDialog(entry: Entry | null, answers: Answers = {}) {
  const onClose = vi.fn();
  const rendered = renderWith(
    <FaqEntryDialog open onClose={onClose} entry={entry} />,
    {
      user: ADMIN,
      answers: {
        "admin.embeds.channels": [],
        "admin.embeds.roles": [],
        ...answers,
      },
    },
  );
  return { ...rendered, onClose };
}

describe("FaqEntryDialog", () => {
  it("creates an entry with trimmed fields", async () => {
    const { user, backend, onClose } = renderDialog(null, {
      "admin.faq.create": ENTRY,
    });

    await user.type(screen.getByLabelText("Title"), " How to Register ");
    await user.type(screen.getByLabelText("Keywords"), " register ");
    await user.type(screen.getByLabelText("Response"), " Run /register ");
    await user.clear(screen.getByLabelText("Priority"));
    await user.type(screen.getByLabelText("Priority"), "7");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("FAQ entry created")).toBeTruthy();
    expect(backend.inputsOf("admin.faq.create")).toEqual([
      {
        title: "How to Register",
        matchMode: "keywords",
        pattern: "register",
        response: "Run /register",
        priority: 7,
        enabled: false,
      },
    ] satisfies RouterInput["admin"]["faq"]["create"][]);
    expect(onClose).toHaveBeenCalled();
  });

  it("refuses to save with a field left blank", async () => {
    const { user, backend } = renderDialog(null);

    await user.type(screen.getByLabelText("Title"), "Title only");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("All fields are required")).toBeTruthy();
    expect(backend.inputsOf("admin.faq.create")).toEqual([]);
  });

  it("shows why the server refused a regex and stays open", async () => {
    const { user, onClose } = renderDialog(null, {
      "admin.faq.create": fails(
        "BAD_REQUEST",
        "Invalid regex pattern: missing closing )",
      ),
    });

    await user.type(screen.getByLabelText("Title"), "Broken");
    await user.click(screen.getByRole("tab", { name: "Regex" }));
    await user.type(screen.getByLabelText("Pattern (Regex)"), "(unclosed");
    await user.type(screen.getByLabelText("Response"), "Hi");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(
      await screen.findByText("Invalid regex pattern: missing closing )"),
    ).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("leaves judging regex syntax to the server", async () => {
    const { user, backend } = renderDialog(null, {
      "admin.faq.create": ENTRY,
    });

    await user.type(screen.getByLabelText("Title"), "Joining");
    await user.click(screen.getByRole("tab", { name: "Regex" }));
    await user.type(
      screen.getByLabelText("Pattern (Regex)"),
      "(?P<topic>how.*join)",
    );
    await user.type(screen.getByLabelText("Response"), "Hi");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("FAQ entry created")).toBeTruthy();
    expect(backend.inputsOf("admin.faq.create")).toEqual([
      {
        title: "Joining",
        matchMode: "regex",
        pattern: "(?P<topic>how.*join)",
        response: "Hi",
        priority: 0,
        enabled: true,
      },
    ] satisfies RouterInput["admin"]["faq"]["create"][]);
  });

  it("saves changes to an existing entry", async () => {
    const { user, backend } = renderDialog(ENTRY, {
      "admin.faq.update": ENTRY,
    });

    const title = screen.getByLabelText("Title");
    expect(title).toHaveProperty("value", "How to Register");
    await user.clear(title);
    await user.type(title, "Registering");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("FAQ entry updated")).toBeTruthy();
    expect(backend.inputsOf("admin.faq.update")).toEqual([
      {
        id: 4,
        title: "Registering",
        matchMode: "keywords",
        pattern: "register, sign up",
        response: "Run /register in Discord.",
        priority: 10,
        enabled: true,
      },
    ] satisfies RouterInput["admin"]["faq"]["update"][]);
  });

  it("stays open when the save fails", async () => {
    const { user, onClose } = renderDialog(ENTRY, {
      "admin.faq.update": fails(
        "CONFLICT",
        "A FAQ entry with that title exists",
      ),
    });

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("A FAQ entry with that title exists"),
    ).toBeTruthy();
    await waitFor(() => expect(onClose).not.toHaveBeenCalled());
  });
});
