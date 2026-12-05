import { describe, it, expect } from "vitest";
import {
  type GuildMember,
  PermissionFlagsBits,
  PermissionsBitField,
  type Role,
} from "discord.js";
import { getUnassignableReason } from "@/discord/utils/roles/self-assignable";

const EVERYONE_ID = "1";
const ROLE_ID = "2";

function makeRole({
  permissions = 0n,
  managed = false,
  channelAllow,
  position = 1,
}: {
  permissions?: bigint;
  managed?: boolean;
  channelAllow?: bigint;
  position?: number;
} = {}) {
  const everyone = {
    id: EVERYONE_ID,
    permissions: new PermissionsBitField(0n),
  };

  const overwrites = new Map(
    channelAllow === undefined
      ? []
      : [[ROLE_ID, { allow: new PermissionsBitField(channelAllow) }]],
  );

  const channel = {
    isThread: () => false,
    permissionOverwrites: { cache: overwrites },
    permissionsFor: () => new PermissionsBitField(0n),
    toString: () => "#testing",
  };

  const role = {
    id: ROLE_ID,
    managed,
    position,
    permissions: new PermissionsBitField(permissions),
    guild: {
      roles: { everyone },
      channels: { cache: new Map([["10", channel]]) },
    },
  };

  return role as unknown as Role;
}

function makeMe(highestPosition = 5) {
  return {
    roles: {
      highest: {
        comparePositionTo: (role: { position: number }) =>
          highestPosition - role.position,
      },
    },
  } as unknown as GuildMember;
}

describe("getUnassignableReason", () => {
  it("allows a plain role below the bot", () => {
    expect(getUnassignableReason(makeRole(), makeMe())).toBeNull();
  });

  it("allows a role that grants everyday chat and voice permissions", () => {
    const role = makeRole({
      permissions:
        PermissionFlagsBits.SendMessages |
        PermissionFlagsBits.AttachFiles |
        PermissionFlagsBits.Connect |
        PermissionFlagsBits.Speak,
    });

    expect(getUnassignableReason(role, makeMe())).toBeNull();
  });

  it("allows a role that opens a channel", () => {
    const role = makeRole({ channelAllow: PermissionFlagsBits.ViewChannel });

    expect(getUnassignableReason(role, makeMe())).toBeNull();
  });

  it("rejects a role with moderation permissions", () => {
    const role = makeRole({ permissions: PermissionFlagsBits.BanMembers });

    expect(getUnassignableReason(role, makeMe())).toBe(
      "grants moderation permissions (BanMembers)",
    );
  });

  it("rejects a role that can pin messages", () => {
    const role = makeRole({ permissions: PermissionFlagsBits.PinMessages });

    expect(getUnassignableReason(role, makeMe())).toBe(
      "grants moderation permissions (PinMessages)",
    );
  });

  it("rejects a role with moderation permissions in a channel", () => {
    const role = makeRole({
      channelAllow:
        PermissionFlagsBits.ViewChannel | PermissionFlagsBits.ManageMessages,
    });

    expect(getUnassignableReason(role, makeMe())).toBe(
      "grants moderation permissions in #testing (ManageMessages)",
    );
  });

  it("rejects a managed role", () => {
    expect(getUnassignableReason(makeRole({ managed: true }), makeMe())).toBe(
      "is managed by an integration",
    );
  });

  it("rejects a role at or above the bot", () => {
    expect(getUnassignableReason(makeRole({ position: 5 }), makeMe(5))).toBe(
      "is at or above my highest role",
    );
  });
});
