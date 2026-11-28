import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadBlob, downloadUrl } from "@/lib/download";

const { createObjectURL, revokeObjectURL } = URL;

describe("download", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
  });

  it("clicks a link that saves the url under the file name", () => {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });

    downloadUrl("https://cdn.example/pack.zip", "pack.zip");

    expect(clicked).toHaveLength(1);
    expect(clicked[0].href).toBe("https://cdn.example/pack.zip");
    expect(clicked[0].download).toBe("pack.zip");
  });

  it("saves a blob through an object url and frees it afterwards", () => {
    const events: string[] = [];
    URL.createObjectURL = () => {
      events.push("create");
      return "blob:local/1";
    };
    URL.revokeObjectURL = (url: string) => void events.push(`revoke ${url}`);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      events.push(`click ${this.href} ${this.download}`);
    });

    downloadBlob(new Blob(["a,b"], { type: "text/csv" }), "export.csv");

    expect(events).toEqual([
      "create",
      "click blob:local/1 export.csv",
      "revoke blob:local/1",
    ]);
  });
});
