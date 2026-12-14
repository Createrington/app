import {
  route,
  modCurrencyMutationLimiter,
  requireKnownPlayer,
  requireServerToken,
  validate,
  verifyModJWT,
  verifyServerIP,
} from "@/app/middleware";
import { Router } from "express";
import { TreasuryController } from "./treasury.controller";
import {
  TreasuryAccountsQuerySchema,
  TreasuryAutomatedDepositBodySchema,
  TreasuryContributeBodySchema,
  TreasuryDissolutionBodySchema,
  TreasuryHistoryQuerySchema,
  TreasuryOfficerSpendingBodySchema,
  TreasuryQuerySchema,
  TreasuryReceiptQuerySchema,
} from "./treasury.schemas";

const router = Router();

router.get(
  "/",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    validate({ query: TreasuryQuerySchema }),
    TreasuryController.getState,
  ),
);

router.get(
  "/history",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    validate({ query: TreasuryHistoryQuerySchema }),
    TreasuryController.getHistory,
  ),
);

router.get(
  "/operation",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    validate({ query: TreasuryReceiptQuerySchema }),
    TreasuryController.getReceipt,
  ),
);

router.get(
  "/accounts",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireServerToken,
    validate({ query: TreasuryAccountsQuerySchema }),
    TreasuryController.getAccounts,
  ),
);

router.post(
  "/contribute",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireKnownPlayer,
    modCurrencyMutationLimiter,
    validate({ body: TreasuryContributeBodySchema }),
    TreasuryController.contribute,
  ),
);

router.post(
  "/deposit-cash",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireKnownPlayer,
    modCurrencyMutationLimiter,
    validate({ body: TreasuryContributeBodySchema }),
    TreasuryController.depositCash,
  ),
);

router.post(
  "/deposit-automated",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireServerToken,
    validate({ body: TreasuryAutomatedDepositBodySchema }),
    TreasuryController.depositAutomated,
  ),
);

router.post(
  "/officer-spending",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireKnownPlayer,
    modCurrencyMutationLimiter,
    validate({ body: TreasuryOfficerSpendingBodySchema }),
    TreasuryController.setOfficerSpending,
  ),
);

router.post(
  "/dissolution/begin",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireServerToken,
    validate({ body: TreasuryDissolutionBodySchema }),
    TreasuryController.beginDissolution,
  ),
);

router.post(
  "/dissolution/cancel",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireServerToken,
    validate({ body: TreasuryDissolutionBodySchema }),
    TreasuryController.cancelDissolution,
  ),
);

router.post(
  "/dissolution/complete",
  ...route(
    "public",
    verifyServerIP,
    verifyModJWT,
    requireServerToken,
    validate({ body: TreasuryDissolutionBodySchema }),
    TreasuryController.completeDissolution,
  ),
);

export default router;
