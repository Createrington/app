import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApplyToJoin } from "@/features/apply-to-join/ApplyToJoin";
import type { RouterOutput } from "@/lib/trpc";
import { fails } from "@/test/backend";
import { renderWith } from "@/test/render";

type Status = RouterOutput["public"]["waitlists"]["status"];

const OPEN: Status = { mode: "open" };
const WAITLIST: Status = { mode: "waitlist" };

describe("ApplyToJoin", () => {
  it("shows a loading state while the status is fetched", () => {
    renderWith(<ApplyToJoin />, {
      answers: { "public.waitlists.status": () => new Promise(() => {}) },
    });

    expect(screen.getByRole("status", { name: "Loading..." })).toBeTruthy();
  });

  it("walks a new player through registering when spots are open", async () => {
    renderWith(<ApplyToJoin />, {
      answers: { "public.waitlists.status": OPEN },
    });

    expect(await screen.findByText("Open Enrollment")).toBeTruthy();
    expect(
      screen.getByText(
        "Click Register in the verification channel and enter your Minecraft username.",
      ),
    ).toBeTruthy();
  });

  it("points the player at the waitlist when the server is full", async () => {
    renderWith(<ApplyToJoin />, {
      answers: { "public.waitlists.status": WAITLIST },
    });

    expect(await screen.findByText("Waitlist")).toBeTruthy();
    expect(
      screen.getByText("Click Join Waitlist in the verification channel."),
    ).toBeTruthy();
  });

  it("links the Discord invite and the policies", async () => {
    renderWith(<ApplyToJoin />, {
      answers: { "public.waitlists.status": OPEN },
    });

    const discord = await screen.findByRole("link", {
      name: "Join Our Discord",
    });
    expect(discord.getAttribute("href")).toMatch(/^https:\/\/discord/);
    expect(
      screen.getByRole("link", { name: "Rules" }).getAttribute("href"),
    ).toBe("/rules");
    expect(
      screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href"),
    ).toBe("/privacy");
  });

  it("offers a retry when the status cannot be loaded", async () => {
    const { user, backend } = renderWith(<ApplyToJoin />, {
      answers: { "public.waitlists.status": fails("SERVICE_UNAVAILABLE") },
    });

    expect(
      await screen.findByText("Couldn't load the application status."),
    ).toBeTruthy();
    backend.answer("public.waitlists.status", WAITLIST);
    await user.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("Waitlist")).toBeTruthy();
  });
});
