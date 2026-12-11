import {
  internalSsoLimiter,
  route,
  validate,
  verifyInternalSecret,
} from "@/app/middleware";
import { Router } from "express";
import { InternalMemberLookupController } from "./member-lookup.controller";
import { MemberLookupBodySchema } from "./member-lookup.schemas";

const router = Router();

router.post(
  "/",
  ...route(
    "public",
    internalSsoLimiter,
    verifyInternalSecret,
    validate({ body: MemberLookupBodySchema }),
    InternalMemberLookupController.lookup,
  ),
);

export default router;
