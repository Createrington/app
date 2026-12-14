import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";
import express, { type Request, type Response } from "express";
import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";

vi.mock("@/config", () => ({
  default: { envMode: { isProd: false, isDev: false } },
}));
vi.mock("@/db/utils", async () =>
  (await import("@/tests/helpers/mocks/db-utils")).dbUtilsMock(),
);

import { rejectAmbiguousPath } from "@/app/middleware/request-path.middleware";
import { errorHandler } from "@/app/middleware/error-handler";

let server: Server;
let port: number;
const trpcMount = vi.fn((_req: Request, res: Response) => {
  res.json({ ok: true });
});

beforeEach(() => {
  trpcMount.mockClear();
});

beforeAll(async () => {
  const app = express();
  app.use(rejectAmbiguousPath);
  app.get("/api/launcher/updates/:platform/:version", (req, res) => {
    res.json({ version: req.params.version });
  });
  app.use("/trpc", trpcMount);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function rawGet(path: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

describe("rejectAmbiguousPath", () => {
  it.each([
    "/trpc/../api/launcher/auth/owner.launcherReleases.list",
    "/trpc/%2e%2e/api/launcher/auth/owner.launcherReleases.list",
    "/trpc/x/..%2f..%2fapi/launcher/auth/owner.launcherReleases.list",
  ])("answers 400 before %s reaches the tRPC mount", async (path) => {
    const { status } = await rawGet(path);

    expect(status).toBe(400);
    expect(trpcMount).not.toHaveBeenCalled();
  });

  it("lets a launcher update check with a dotted version through", async () => {
    const { status, body } = await rawGet(
      "/api/launcher/updates/windows-x86_64/0.6.3",
    );

    expect(status).toBe(200);
    expect(JSON.parse(body)).toEqual({ version: "0.6.3" });
  });

  it("lets a batched tRPC call through", async () => {
    const { status } = await rawGet(
      "/trpc/servers.list,players.list?batch=1&input=%7B%7D",
    );

    expect(status).toBe(200);
    expect(trpcMount).toHaveBeenCalledOnce();
  });
});
