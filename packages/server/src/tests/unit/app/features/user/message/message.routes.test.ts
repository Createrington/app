import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
} from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

vi.mock("@/config", () => ({
  default: {
    envMode: { isProd: false, isDev: false },
    redis: { url: null },
    meta: { links: { website: "http://localhost:3000" } },
    app: {
      devClientOrigin: "http://localhost:3000",
      auth: {
        accessToken: { secret: "w".repeat(40), expiresIn: "15m" },
        modAccessToken: { secret: "m".repeat(40) },
        launcherAccessToken: { secret: "l".repeat(40) },
        sso: { corsOrigins: [] },
      },
    },
  },
}));
vi.mock("@/db", () => ({ Q: {} }));
vi.mock("@/http-logger", () => ({ httpLogger: { info: vi.fn() } }));
vi.mock("@/services/auth/token/access-cookie.service", () => ({
  accessCookieService: {
    isEnabled: () => true,
    extractFromRequest: () => "cookie-token",
  },
}));
vi.mock("@/services/auth/jwt", () => ({
  jwtService: {
    verify: vi.fn(async () => ({
      discordId: "100000000000000001",
      minecraftUsername: "Steve",
      minecraftUuid: "069a79f4-44e9-4726-a5be-fca90e38aaf5",
      role: "user",
      isAdmin: false,
    })),
  },
}));
vi.mock("@/services/auth/admin-status/admin-status.service", async () =>
  (await import("@/tests/helpers/mocks/auth")).authMocks.adminStatus(),
);
vi.mock("@/services", () => ({
  getService: async () => ({ send: sendMock }),
  Services: { MESSAGE_SERVICE: "MESSAGE_SERVICE" },
}));
vi.mock("@/services/discord/message/cache", () => ({
  MESSAGE_CACHE_CONFIG: { servers: [{ serverId: 1, channelId: "chan-1" }] },
}));

import express from "express";
import { errorHandler } from "@/app/middleware/error-handler";
import messageRoutes from "@/app/features/user/message/message.routes";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/messages", messageRoutes);
  app.use(errorHandler);
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  sendMock.mockReset();
  sendMock.mockResolvedValue({ id: "m1" });
});

function post(headers: Record<string, string>): Promise<Response> {
  return fetch(`${baseUrl}/api/messages`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ serverId: "1", content: "hello" }),
  });
}

describe("POST /api/messages", () => {
  it("refuses a cookie-authenticated post from an untrusted origin", async () => {
    const res = await post({ origin: "https://evil.createrington.com" });

    expect(res.status).toBe(403);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("refuses a post with no origin at all", async () => {
    const res = await post({});

    expect(res.status).toBe(403);
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("relays a post from the site's own origin", async () => {
    const res = await post({ origin: "http://localhost:3000" });

    expect(res.status).toBeLessThan(300);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });
});
