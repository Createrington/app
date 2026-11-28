import { afterEach, describe, expect, it } from "vitest";
import type { SendMessageResponse } from "@createrington/shared/api";
import { messagesApi } from "@/services/api/user/messages";

const SENT: SendMessageResponse["data"] = {
  messageId: "1310000000000000001",
  serverId: 2,
  channelId: "1200000000000000001",
};

const original = globalThis.fetch;

function captureUploads() {
  const bodies: FormData[] = [];
  globalThis.fetch = async (
    resource: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const request = new Request(resource, init);
    bodies.push(await request.formData());
    return new Response(
      JSON.stringify({ success: true, data: SENT, message: "Sent" }),
      { headers: { "content-type": "application/json" } },
    );
  };
  return bodies;
}

describe("messagesApi.send", () => {
  afterEach(() => {
    globalThis.fetch = original;
  });

  it("uploads the message as a form with the server id and text", async () => {
    const bodies = captureUploads();

    await expect(
      messagesApi.send({ serverId: 2, content: "hello" }),
    ).resolves.toEqual(SENT);

    const [body] = bodies;
    expect(body?.get("serverId")).toBe("2");
    expect(body?.get("content")).toBe("hello");
    expect(body?.has("image")).toBe(false);
  });

  it("leaves out empty text", async () => {
    const bodies = captureUploads();

    await messagesApi.send({ serverId: 1, content: "" });

    const [body] = bodies;
    expect(body?.get("serverId")).toBe("1");
    expect(body?.has("content")).toBe(false);
  });
});
