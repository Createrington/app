import type { NextFunction, Request, Response } from "express";
import { BadRequestError } from "@/errors";
import { hasAmbiguousPath } from "@/utils/request-path";

export function rejectAmbiguousPath(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (hasAmbiguousPath(req.url)) {
    next(new BadRequestError("Malformed request path"));
    return;
  }
  next();
}
