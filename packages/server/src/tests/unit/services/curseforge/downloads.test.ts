import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/curseforge/client", () => ({
  cfRead: vi.fn(async () => ({ data: "https://edge.forgecdn.net/mod.jar" })),
}));

import { downloadModFile } from "@/services/curseforge/downloads";

const fetchMock = vi.fn<typeof fetch>();
let dir: string;

function streamOf(
  chunks: Uint8Array[],
  failAfter?: number,
): ReadableStream<Uint8Array> {
  let sent = 0;
  return new ReadableStream({
    pull(controller) {
      if (failAfter !== undefined && sent === failAfter) {
        controller.error(new Error("connection reset"));
        return;
      }
      if (sent === chunks.length) {
        controller.close();
        return;
      }
      controller.enqueue(chunks[sent++]);
    },
  });
}

const CHUNKS = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5, 6])];

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "cf-download-"));
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await fs.rm(dir, { recursive: true, force: true });
});

describe("downloadModFile", () => {
  it("saves the whole file under its name", async () => {
    fetchMock.mockResolvedValue(
      new Response(streamOf(CHUNKS), {
        headers: { "content-length": "6" },
      }),
    );

    const saved = await downloadModFile(1, 2, dir, "mod.jar");

    expect(saved).toBe(path.join(dir, "mod.jar"));
    expect([...(await fs.readFile(saved))]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(await fs.readdir(dir)).toEqual(["mod.jar"]);
  });

  it("leaves no file behind when the stream fails halfway", async () => {
    fetchMock.mockResolvedValue(new Response(streamOf(CHUNKS, 1)));

    await expect(downloadModFile(1, 2, dir, "mod.jar")).rejects.toThrow(
      "connection reset",
    );

    expect(await fs.readdir(dir)).toEqual([]);
  });

  it("leaves no file behind when the body is shorter than announced", async () => {
    fetchMock.mockResolvedValue(
      new Response(streamOf(CHUNKS), {
        headers: { "content-length": "10" },
      }),
    );

    await expect(downloadModFile(1, 2, dir, "mod.jar")).rejects.toThrow(
      "ended at 6 of 10 bytes",
    );

    expect(await fs.readdir(dir)).toEqual([]);
  });
});
