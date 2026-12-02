import { redisService } from "@/services/redis";
import { OneTimeStore } from "@/services/auth/one-time-store";
import type { SsoSharedData } from "@createrington/shared/auth";

const codes = new OneTimeStore<SsoSharedData>(redisService, {
  keyPrefix: "auth:sso:code",
  ttlMs: 60 * 1000,
  tokenBytes: 32,
  maxMemoryEntries: 10_000,
});

/** Mint a single-use code for the payload, valid for 60s. Null when too many are open in memory. */
export function issueSsoCode(payload: SsoSharedData): Promise<string | null> {
  return codes.issue(payload);
}

/** Redeem a code: returns the payload once. Null if unknown, expired or already redeemed. */
export function consumeSsoCode(code: string): Promise<SsoSharedData | null> {
  return codes.consume(code);
}
