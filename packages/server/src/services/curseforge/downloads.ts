import fs from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { z } from "zod";
import {
  curseforgeData,
  type FileSource,
} from "@createrington/content-gateway-client";
import { contentGateway, currentContentPool } from "@/services/content-gateway";
import { cfRead } from "./client";

export const CF_DOWNLOAD_TIMEOUT_MS = 120_000;

/** Fetch the direct download URL for a specific mod file */
export async function getModFileDownloadUrl(
  modId: number,
  fileId: number,
): Promise<string> {
  const body = await cfRead(
    `mods/${modId}/files/${fileId}/download-url`,
    {},
    curseforgeData(z.string()),
    "getDownloadUrl",
  );
  return body.data;
}

export interface CurseForgeFileDownload {
  source: FileSource | null;
  url: string | null;
  retry: boolean;
}

/**
 * A download address per CurseForge file id, from the gateway's resolve:
 * CurseForge's own link, else Modrinth's copy of the file found by SHA-1,
 * else, when `cdn` is on, the file's built address on CurseForge's CDN when
 * it answers there with the file's size. A file CurseForge does not know
 * comes back with no source. Throws when the gateway refuses the call or
 * CurseForge cannot be asked.
 */
export async function resolveFileDownloads(
  fileIds: number[],
  options: { cdn: boolean; timeoutMs?: number },
): Promise<Map<number, CurseForgeFileDownload>> {
  if (fileIds.length === 0) return new Map();
  const { files } = await contentGateway().resolve(fileIds, {
    cdn: options.cdn,
    pool: currentContentPool(),
    timeoutMs: options.timeoutMs,
  });
  return new Map(
    files.map((file) => [
      file.fileId,
      {
        source: file.source ?? null,
        url: file.url ?? null,
        retry: file.retry,
      },
    ]),
  );
}

/**
 * Download a mod file from CurseForge into the given directory using a stream
 * pipeline, returning the saved file's absolute path. The file only appears
 * under its name once the whole body arrived, so a failed download leaves
 * nothing behind.
 */
export async function downloadModFile(
  modId: number,
  fileId: number,
  destDir: string,
  fileName: string,
): Promise<string> {
  const downloadUrl = await getModFileDownloadUrl(modId, fileId);

  const destPath = path.join(destDir, fileName);
  await fs.promises.mkdir(destDir, { recursive: true });

  const res = await fetch(downloadUrl, {
    signal: AbortSignal.timeout(CF_DOWNLOAD_TIMEOUT_MS),
  });
  if (!res.ok || !res.body) {
    throw new Error(
      `CurseForge download failed (${res.status}) for mod ${modId} file ${fileId}`,
    );
  }

  const partPath = `${destPath}.part`;
  const readable = Readable.fromWeb(
    res.body as import("node:stream/web").ReadableStream,
  );
  try {
    await pipeline(readable, fs.createWriteStream(partPath));
    const expectedBytes = res.headers.has("content-encoding")
      ? 0
      : Number(res.headers.get("content-length"));
    const { size } = await fs.promises.stat(partPath);
    if (expectedBytes > 0 && size !== expectedBytes) {
      throw new Error(
        `CurseForge download of mod ${modId} file ${fileId} ended at ${size} of ${expectedBytes} bytes`,
      );
    }
    await fs.promises.rename(partPath, destPath);
  } catch (error) {
    await fs.promises.rm(partPath, { force: true });
    throw error;
  }

  return destPath;
}
