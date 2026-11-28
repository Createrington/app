import { afterEach, describe, expect, it } from "vitest";
import { api, type ApiError } from "@/services/api/client";
import { getAccessToken, setAccessToken } from "@/services/auth/token-manager";
import { fails, mockBackend, resetBackend, type Answers } from "@/test/backend";

function backendWith(answers: Answers) {
  const backend = mockBackend(answers);
  const answered = globalThis.fetch;
  const sent: Request[] = [];
  globalThis.fetch = (resource: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(resource, init);
    sent.push(request.clone());
    return answered(request);
  };
  return { backend, sent };
}

describe("api client", () => {
  afterEach(() => {
    setAccessToken(null);
    const unanswered = resetBackend();
    expect(unanswered).toEqual([]);
  });

  it("sends the access token and a request id with every call", async () => {
    setAccessToken("current-token");
    const { sent } = backendWith({ "GET /api/servers": { servers: [] } });

    await expect(api.get("api/servers")).resolves.toEqual({ servers: [] });

    expect(sent[0]?.headers.get("Authorization")).toBe("Bearer current-token");
    expect(sent[0]?.headers.get("X-Request-ID")).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent[0]?.credentials).toBe("include");
  });

  it("sends no authorization header while signed out", async () => {
    const { sent } = backendWith({ "GET /api/servers": { servers: [] } });

    await api.get("api/servers");

    expect(sent[0]?.headers.has("Authorization")).toBe(false);
  });

  it("drops empty query params and stringifies the rest", async () => {
    const { backend } = backendWith({ "GET /api/players": [] });

    await api.get("api/players", {
      page: 2,
      online: true,
      search: undefined as unknown as string,
    });

    expect(String(backend.inputsOf("GET /api/players")[0])).toBe(
      "page=2&online=true",
    );
  });

  it("posts a JSON body", async () => {
    const { backend } = backendWith({ "POST /api/votes": { ok: true } });

    await api.post("api/votes", { site: "planetminecraft" });

    expect(backend.inputsOf("POST /api/votes")).toEqual([
      { site: "planetminecraft" },
    ]);
  });

  it("surfaces the server's message and error code", async () => {
    backendWith({ "POST /api/teams": fails("CONFLICT", "Name already taken") });

    const error = (await api
      .post("api/teams", { name: "Rails" })
      .catch((caught: unknown) => caught)) as ApiError;

    expect(error.message).toBe("Name already taken");
    expect(error.code).toBe("CONFLICT");
    expect(error.response.status).toBe(409);
  });

  it("refreshes the session and repeats a call that came back unauthorized", async () => {
    setAccessToken("stale-token");
    let calls = 0;
    const { sent } = backendWith({
      "GET /api/me": () =>
        ++calls === 1 ? fails("UNAUTHORIZED") : { name: "Steve" },
      "POST /api/auth/refresh": {
        success: true,
        data: { accessToken: "fresh-token", user: { discordId: "1" } },
      },
    });

    await expect(api.get("api/me")).resolves.toEqual({ name: "Steve" });

    expect(getAccessToken()).toBe("fresh-token");
    const repeats = sent.filter((request) => request.url.endsWith("/api/me"));
    expect(
      repeats.map((request) => request.headers.get("Authorization")),
    ).toEqual(["Bearer stale-token", "Bearer fresh-token"]);
  });

  it("retries a read once the server recovers", async () => {
    let calls = 0;
    const { backend } = backendWith({
      "GET /api/servers": () =>
        ++calls === 1 ? fails("SERVICE_UNAVAILABLE") : { servers: [] },
    });

    await expect(api.get("api/servers")).resolves.toEqual({ servers: [] });

    expect(backend.inputsOf("GET /api/servers")).toHaveLength(2);
  });

  it("never repeats a failed post, which may already have taken effect", async () => {
    const { backend } = backendWith({
      "POST /api/votes": fails("INTERNAL_SERVER_ERROR"),
    });

    await expect(api.post("api/votes", {})).rejects.toThrow();

    expect(backend.inputsOf("POST /api/votes")).toHaveLength(1);
  });

  it("downloads a file as a blob", async () => {
    backendWith({
      "GET /api/export": new Response("a,b\n1,2", {
        headers: { "content-type": "text/csv" },
      }),
    });

    const blob = await api.download("api/export", { format: "csv" });

    expect(blob.type).toBe("text/csv");
    await expect(blob.text()).resolves.toBe("a,b\n1,2");
  });
});
