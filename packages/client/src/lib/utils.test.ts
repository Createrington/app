import { describe, expect, it } from "vitest";
import { cn, numberToHex } from "@/lib/utils";

describe("cn", () => {
  it("joins truthy classes and lets the later tailwind class win", () => {
    expect(cn("px-2", false, "text-sm", "px-4")).toBe("text-sm px-4");
  });
});

describe("numberToHex", () => {
  it("writes a colour as a six digit hex code", () => {
    expect(numberToHex(0xff8800)).toBe("#ff8800");
  });

  it("pads dark colours with leading zeros", () => {
    expect(numberToHex(0x0000ff)).toBe("#0000ff");
    expect(numberToHex(0)).toBe("#000000");
  });
});
