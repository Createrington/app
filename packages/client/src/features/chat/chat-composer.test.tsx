import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/contexts/auth/types";
import { ChatComposer } from "@/features/chat/chat-composer";
import { deferred } from "@/test/backend";
import { PLAYER, renderWith } from "@/test/render";

type Fields = Record<string, string>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function answerMessagePosts(answer: () => Response | Promise<Response>) {
  const sent: Fields[] = [];
  const backendFetch = globalThis.fetch;
  vi.stubGlobal(
    "fetch",
    async (resource: RequestInfo | URL, init?: RequestInit) => {
      const request =
        resource instanceof Request ? resource : new Request(resource, init);
      const { pathname } = new URL(request.url, window.location.origin);
      if (request.method !== "POST" || pathname !== "/api/messages") {
        return backendFetch(resource, init);
      }
      const form = await request.formData();
      sent.push(
        Object.fromEntries(
          [...form.entries()].map(([key, value]) => [
            key,
            typeof value === "string" ? value : value.name,
          ]),
        ),
      );
      return answer();
    },
  );
  return sent;
}

const SENT = { success: true, data: { messageId: "m1" } };

function renderComposer(
  serverId: number | null = 1,
  user: User | null = PLAYER,
) {
  const rendered = renderWith(<ChatComposer serverId={serverId} />, { user });
  return {
    ...rendered,
    box: screen.getByRole("textbox"),
    attach: screen.getByRole("button", { name: "Attach an image" }),
    send: screen.getByRole("button", { name: "Send message" }),
    fileInput:
      rendered.container.querySelector<HTMLInputElement>('input[type="file"]')!,
  };
}

function image(name = "base.png", type = "image/png"): File {
  return new File(["png"], name, { type });
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
});

describe("ChatComposer", () => {
  it("asks a visitor to log in and keeps everything off", () => {
    const { box, attach, send } = renderComposer(1, null);

    expect(box.getAttribute("placeholder")).toBe("Log in to send messages");
    expect(box).toHaveProperty("disabled", true);
    expect(attach).toHaveProperty("disabled", true);
    expect(send).toHaveProperty("disabled", true);
  });

  it("stays off until it knows which server to post to", () => {
    const { box } = renderComposer(null);

    expect(box).toHaveProperty("disabled", true);
  });

  it("keeps the send button off until something is written", async () => {
    const { user, box, send } = renderComposer();

    expect(send).toHaveProperty("disabled", true);
    await user.type(box, "   ");
    expect(send).toHaveProperty("disabled", true);
    await user.type(box, "hi");

    expect(send).toHaveProperty("disabled", false);
  });

  it("posts the trimmed message on Enter and clears the box", async () => {
    const { user, box } = renderComposer(3);
    const sent = answerMessagePosts(() => json(SENT));

    await user.type(box, "  anyone at spawn?  {Enter}");

    await waitFor(() => expect(box).toHaveProperty("value", ""));
    expect(sent).toEqual([{ serverId: "3", content: "anyone at spawn?" }]);
  });

  it("starts a new line on Shift+Enter instead of posting", async () => {
    const { user, box } = renderComposer();
    const sent = answerMessagePosts(() => json(SENT));

    await user.type(box, "first{Shift>}{Enter}{/Shift}second");

    expect(box).toHaveProperty("value", "first\nsecond");
    expect(sent).toEqual([]);
  });

  it("locks the box while the message is on its way", async () => {
    const { user, box, send } = renderComposer();
    const reply = deferred<Response>();
    answerMessagePosts(() => reply.promise);

    await user.type(box, "hello");
    await user.click(send);

    await waitFor(() => expect(box).toHaveProperty("disabled", true));
    reply.resolve(json(SENT));
    await act(() => reply.promise);
    await waitFor(() => expect(box).toHaveProperty("disabled", false));
  });

  it("keeps the message and shows why it was refused", async () => {
    const { user, box } = renderComposer();
    answerMessagePosts(() =>
      json({ message: "You are muted", error: { code: "FORBIDDEN" } }, 403),
    );

    await user.type(box, "hello{Enter}");

    expect(await screen.findByText("You are muted")).toBeTruthy();
    expect(box).toHaveProperty("value", "hello");
  });

  it("shows a picked image before it is sent and lets it be removed", async () => {
    const { user, fileInput, send } = renderComposer();

    await user.upload(fileInput, image());

    expect(screen.getByRole("img", { name: "preview" })).toBeTruthy();
    expect(screen.getByText("0.0MB")).toBeTruthy();
    expect(send).toHaveProperty("disabled", false);
    await user.click(screen.getByRole("button", { name: "Remove image" }));

    expect(screen.queryByRole("img", { name: "preview" })).toBeNull();
  });

  it("refuses a file that is not an image", () => {
    const { fileInput } = renderComposer();

    fireEvent.change(fileInput, {
      target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] },
    });

    expect(screen.getByText("Only image files are allowed")).toBeTruthy();
    expect(screen.queryByRole("img", { name: "preview" })).toBeNull();
  });

  it("refuses an image over 10 MB and clears the warning on a good one", async () => {
    const { user, fileInput } = renderComposer();
    const big = image("huge.png");
    Object.defineProperty(big, "size", { value: 10 * 1024 * 1024 + 1 });

    await user.upload(fileInput, big);
    expect(screen.getByText("Image must be 10 MB or smaller")).toBeTruthy();
    await user.upload(fileInput, image());

    expect(screen.queryByText("Image must be 10 MB or smaller")).toBeNull();
    expect(screen.getByRole("img", { name: "preview" })).toBeTruthy();
  });
});
