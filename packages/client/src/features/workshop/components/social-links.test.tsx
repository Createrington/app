import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SocialLinks } from "@/features/workshop/components/social-links";
import { renderWith } from "@/test/render";

describe("SocialLinks", () => {
  it("links the Discord thread and the CurseForge page in a new tab", () => {
    renderWith(
      <SocialLinks
        discordThreadUrl="https://discord.com/channels/1/2"
        websiteUrl="https://www.curseforge.com/minecraft/mc-mods/create"
      />,
    );

    const discord = screen.getByRole("link", { name: "Discuss on Discord" });
    expect(discord.getAttribute("href")).toBe(
      "https://discord.com/channels/1/2",
    );
    expect(discord.getAttribute("target")).toBe("_blank");
    expect(
      screen
        .getByRole("link", { name: "View on CurseForge" })
        .getAttribute("href"),
    ).toBe("https://www.curseforge.com/minecraft/mc-mods/create");
  });

  it("leaves out links that are missing or not web addresses", () => {
    renderWith(
      <SocialLinks discordThreadUrl={null} websiteUrl="javascript:alert(1)" />,
    );

    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
