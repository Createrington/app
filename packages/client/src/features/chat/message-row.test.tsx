import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  MessageSource,
  type CachedMessage,
  type ParsedEmbed,
} from "@createrington/shared/socket";
import { MessageRow } from "@/features/chat/message-row";
import { renderWith } from "@/test/render";

function message(overrides: Partial<CachedMessage> = {}): CachedMessage {
  return {
    messageId: "m1",
    channelId: "c1",
    serverId: 1,
    authorId: "u1",
    authorUsername: "steve",
    authorDisplayname: "Steve",
    authorAvatarUrl: "",
    authorTag: "steve",
    content: "",
    createdAt: new Date().toISOString(),
    attachments: [],
    embeds: [],
    isBot: false,
    source: MessageSource.DISCORD,
    ...overrides,
  };
}

function attachment(filename: string) {
  return {
    url: `https://cdn.discordapp.com/attachments/${filename}`,
    filename,
    contentType: "image/png",
  };
}

function renderRow(msg: CachedMessage, isFirst = true) {
  const onImageLoad = vi.fn();
  const rendered = renderWith(
    <MessageRow
      message={msg}
      isFirst={isFirst}
      tick={0}
      onImageLoad={onImageLoad}
    />,
  );
  return { ...rendered, onImageLoad };
}

describe("MessageRow", () => {
  it("renders the message as markdown", () => {
    renderRow(message({ content: "meet at **spawn**" }));

    expect(screen.getByRole("strong").textContent).toBe("spawn");
  });

  it("links a shared waypoint to the map", () => {
    renderRow(
      message({
        content:
          "xaero-waypoint:Base:B:120:64:-300:6:false:0:Internal-overworld-waypoints",
      }),
    );

    expect(
      screen.getByRole("link", { name: "Base (120, 64, -300)" }),
    ).toBeTruthy();
  });

  it("marks an edited follow-up message", () => {
    renderRow(
      message({ content: "fixed typo", editedAt: new Date().toISOString() }),
      false,
    );

    expect(screen.getByText("(edited)")).toBeTruthy();
  });

  it("shows image attachments and leaves other files out", () => {
    renderRow(
      message({
        attachments: [
          attachment("base.png"),
          {
            url: "https://cdn.discordapp.com/x.zip",
            filename: "world.zip",
            contentType: "application/zip",
          },
        ],
      }),
    );

    expect(screen.getByRole("img", { name: "base.png" })).toBeTruthy();
    expect(screen.queryByRole("img", { name: "world.zip" })).toBeNull();
  });

  it("opens an image full screen and closes it again", async () => {
    const { user } = renderRow(
      message({ attachments: [attachment("base.png")] }),
    );

    await user.click(screen.getByRole("img", { name: "base.png" }));
    expect(screen.getAllByRole("img", { name: "base.png" })).toHaveLength(2);
    await user.click(screen.getAllByRole("img", { name: "base.png" })[1]);
    expect(screen.getAllByRole("img", { name: "base.png" })).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Close image" }));

    expect(screen.getAllByRole("img", { name: "base.png" })).toHaveLength(1);
  });

  it("counts the images that do not fit in the grid", () => {
    renderRow(
      message({
        attachments: ["a.png", "b.png", "c.png", "d.png", "e.png"].map(
          attachment,
        ),
      }),
    );

    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByText("+2")).toBeTruthy();
  });

  it("plays a gif embed as a looping video", () => {
    const gif: ParsedEmbed = {
      type: "gifv",
      video: { url: "https://media.tenor.com/dance.mp4" },
      thumbnail: { url: "https://media.tenor.com/dance.png" },
    };
    const { container } = renderRow(message({ embeds: [gif] }));

    const video = container.querySelector("video");
    expect(video?.getAttribute("src")).toBe(
      "https://media.tenor.com/dance.mp4",
    );
    expect(video?.loop).toBe(true);
  });

  it("shows an image embed as a picture", () => {
    renderRow(
      message({
        embeds: [
          {
            type: "image",
            title: "Sunset",
            image: { url: "https://i.imgur.com/sunset.png" },
          },
        ],
      }),
    );

    expect(screen.getByRole("img", { name: "Sunset" })).toBeTruthy();
  });

  it("renders a rich embed with its author, title, fields and footer", () => {
    renderRow(
      message({
        isBot: true,
        embeds: [
          {
            type: "rich",
            color: 0xff8800,
            author: { name: "Createrington", url: "https://createrington.com" },
            title: "Server restart",
            description: "Back in **5** minutes",
            fields: [
              { name: "Reason", value: "Mod update", inline: true },
              { name: "Duration", value: "5 minutes" },
            ],
            footer: { text: "Sent by the server" },
          },
        ],
      }),
    );

    expect(screen.getByRole("link", { name: "Createrington" })).toBeTruthy();
    expect(screen.getByText("Server restart")).toBeTruthy();
    expect(screen.getAllByRole("strong").map((el) => el.textContent)).toContain(
      "5",
    );
    expect(screen.getByText("Reason")).toBeTruthy();
    expect(screen.getByText("Mod update")).toBeTruthy();
    expect(screen.getByText("Sent by the server")).toBeTruthy();
  });
});
