import config from "@/config";
import type { Request, RequestHandler } from "express";
import { UnauthorizedError } from "@/errors";
import { timingSafeEqualStrings } from "@/utils/timing-safe-equal";

function carriesSecret(
  req: Request,
  header: string,
  expected: string | null | undefined,
): boolean {
  const provided = req.headers[header];
  return (
    typeof provided === "string" &&
    !!expected &&
    timingSafeEqualStrings(provided, expected)
  );
}

export function requireHeaderSecret(
  header: string,
  secret: () => string | null | undefined,
  label: string,
): RequestHandler {
  return (req, _res, next) => {
    if (!carriesSecret(req, header, secret())) {
      logger.warn(`Invalid ${label} received on ${req.baseUrl}${req.path}`);
      next(new UnauthorizedError(`Invalid ${label}`));
      return;
    }
    next();
  };
}

const INTERNAL_SECRET_HEADER = "x-internal-secret";

export function carriesInternalSecret(req: Request): boolean {
  return carriesSecret(req, INTERNAL_SECRET_HEADER, config.internal.secret);
}

export const verifySyncSecret = requireHeaderSecret(
  "x-sync-secret",
  () => config.sync.secret,
  "sync secret",
);

export const verifyInternalSecret = requireHeaderSecret(
  INTERNAL_SECRET_HEADER,
  () => config.internal.secret,
  "internal secret",
);
