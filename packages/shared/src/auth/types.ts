export const AUTH_ROLES = ["admin", "user", "unverified"] as const;
export type AuthRole = (typeof AUTH_ROLES)[number];

export interface JWTPayload {
  discordId: string;
  username: string;
  avatar?: string;
  role: AuthRole;
  isAdmin: boolean;
  minecraftUuid: string;
  minecraftUsername: string;
}

export interface AuthSession {
  accessToken: string;
  user: JWTPayload;
}

export interface DiscordAuthUrl {
  url: string;
  state: string;
}

export const SSO_SCOPES = [
  "minecraftUsername",
  "playerId",
  "isMember",
  "isOwner",
] as const;
export type SsoScope = (typeof SSO_SCOPES)[number];

export type SsoSharedData = {
  [K in SsoScope]: K extends "isMember" | "isOwner" ? boolean : string;
};
