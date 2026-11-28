import { MutationObserver } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { HTTPError, type NormalizedOptions } from "ky";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient, trpc, type RouterOutput } from "@/lib/trpc";
import { getAccessToken, setAccessToken } from "@/services/auth/token-manager";

function urlOf(input: RequestInfo | URL | undefined): string {
  if (input instanceof Request) return input.url;
  return input instanceof URL ? input.href : (input ?? "");
}

type Overlay = RouterOutput["admin"]["overlay"]["get"];

const OVERLAY: Overlay = {
  scriptUrl: "https://tack.example/loader.js",
  apiUrl: "https://tack.example",
  globalName: "Tack",
  maskAttribute: "data-tack-mask",
  project: "app",
};

function retry(failureCount: number, error: unknown): boolean {
  const policy = queryClient.getDefaultOptions().queries?.retry;
  if (typeof policy !== "function") throw new Error("no retry policy");
  return policy(failureCount, error as Error);
}

function trpcError(httpStatus: number) {
  return new TRPCClientError("failed", {
    result: { error: { data: { httpStatus } } },
  });
}

function httpError(status: number) {
  const request = new Request("https://createrington.test/api/x");
  return new HTTPError(
    new Response(null, { status }),
    request,
    {} as NormalizedOptions,
  );
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("query retry policy", () => {
  it.each([400, 401, 403, 404, 429])(
    "does not retry a tRPC %i, which will fail the same way again",
    (status) => {
      expect(retry(0, trpcError(status))).toBe(false);
    },
  );

  it("does not retry a REST client error", () => {
    expect(retry(0, httpError(404))).toBe(false);
  });

  it("retries server errors and network failures up to three times", () => {
    expect(retry(0, trpcError(500))).toBe(true);
    expect(retry(2, httpError(503))).toBe(true);
    expect(retry(1, new TypeError("Failed to fetch"))).toBe(true);
    expect(retry(3, trpcError(500))).toBe(false);
  });
});

describe("mutation cache", () => {
  it("refreshes the admin log after any mutation settles", async () => {
    const invalidate = vi
      .spyOn(queryClient, "invalidateQueries")
      .mockResolvedValue();

    await new MutationObserver(queryClient, {
      mutationFn: () => Promise.resolve("done"),
    }).mutate();
    await new MutationObserver(queryClient, {
      mutationFn: () => Promise.reject(new Error("nope")),
    })
      .mutate()
      .catch(() => undefined);

    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(invalidate).toHaveBeenCalledWith(trpc.admin.logs.pathFilter());
    invalidate.mockRestore();
  });
});

describe("tRPC link", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("window", new EventTarget());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    queryClient.clear();
    setAccessToken(null);
  });

  function authorizationOf(call: number): string | null {
    const init = fetchMock.mock.calls[call]?.[1];
    return new Headers(init?.headers).get("Authorization");
  }

  it("sends the access token as a bearer header with cookies", async () => {
    setAccessToken("current-token");
    fetchMock.mockResolvedValueOnce(json([{ result: { data: OVERLAY } }]));

    await expect(
      queryClient.fetchQuery(trpc.admin.overlay.get.queryOptions()),
    ).resolves.toEqual(OVERLAY);

    expect(urlOf(fetchMock.mock.calls[0]?.[0])).toMatch(
      /^\/trpc\/admin\.overlay\.get/,
    );
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("include");
    expect(authorizationOf(0)).toBe("Bearer current-token");
  });

  it("refreshes the session and retries a query that came back unauthorized", async () => {
    setAccessToken("stale-token");
    fetchMock
      .mockResolvedValueOnce(
        json(
          [
            {
              error: { message: "x", code: -32001, data: { httpStatus: 401 } },
            },
          ],
          401,
        ),
      )
      .mockResolvedValueOnce(
        json({
          success: true,
          data: { accessToken: "fresh-token", user: { discordId: "1" } },
        }),
      )
      .mockResolvedValueOnce(json([{ result: { data: OVERLAY } }]));

    await expect(
      queryClient.fetchQuery(trpc.admin.overlay.get.queryOptions()),
    ).resolves.toEqual(OVERLAY);

    expect(urlOf(fetchMock.mock.calls[1]?.[0])).toBe("/api/auth/refresh");
    expect(authorizationOf(2)).toBe("Bearer fresh-token");
    expect(getAccessToken()).toBe("fresh-token");
  });
});
