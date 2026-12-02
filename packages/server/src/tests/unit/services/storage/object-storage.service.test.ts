import { describe, it, expect, vi, beforeEach } from "vitest";

const s3 = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@/config", () => ({
  default: {
    r2: {
      enabled: true,
      bucket: "public",
      accountId: "account",
      accessKeyId: "key",
      secretAccessKey: "secret",
      publicUrl: "https://cdn.example.com",
    },
  },
}));

vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    send = s3.send;
  },
  DeleteObjectsCommand: class {
    constructor(public readonly input: unknown) {}
  },
  PutObjectCommand: class {
    constructor(public readonly input: unknown) {}
  },
}));

import { ObjectStorageService } from "@/services/storage/object-storage.service";

describe("ObjectStorageService.delete", () => {
  beforeEach(() => {
    s3.send.mockReset();
  });

  it("deletes every key in one request", async () => {
    s3.send.mockResolvedValue({});

    await new ObjectStorageService().delete(["a.webp", "b.webp"]);

    expect(s3.send).toHaveBeenCalledWith(
      expect.objectContaining({
        input: {
          Bucket: "public",
          Delete: {
            Objects: [{ Key: "a.webp" }, { Key: "b.webp" }],
            Quiet: true,
          },
        },
      }),
    );
  });

  it("throws with each key the bucket refused to delete", async () => {
    s3.send.mockResolvedValue({
      Errors: [{ Key: "b.webp", Code: "AccessDenied", Message: "denied" }],
    });

    await expect(
      new ObjectStorageService().delete(["a.webp", "b.webp"]),
    ).rejects.toThrow(
      "Object storage refused to delete 1 of 2 key(s): b.webp: AccessDenied",
    );
  });

  it("sends nothing for an empty key list", async () => {
    await new ObjectStorageService().delete([]);

    expect(s3.send).not.toHaveBeenCalled();
  });
});
