import { z } from "zod";
import { ADMIN_REASON_MAX_LENGTH } from "@createrington/shared/admin-reason";
import { router, adminProcedure } from "@/trpc/trpc";
import { balanceRepo } from "@/db";
import { trpcError, playerId } from "@/trpc/utils";

const BALANCE_ADJUST_MODES = ["add", "remove", "set"] as const;
const MAX_ADJUSTMENT = 1_000_000_000;

const hasAtMostCents = (value: number) =>
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

export const balanceRouter = router({
  adjust: adminProcedure
    .meta({
      description:
        "Add to, remove from, or set a player's balance. Amounts are in dollars with up to 2 decimals.",
    })
    .input(
      z.object({
        id: playerId(),
        mode: z.enum(BALANCE_ADJUST_MODES),
        amount: z
          .number()
          .min(0)
          .max(MAX_ADJUSTMENT)
          .refine(hasAtMostCents, "Amount can have at most 2 decimal places"),
        reason: z
          .string()
          .trim()
          .min(1, "Reason is required")
          .max(ADMIN_REASON_MAX_LENGTH),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { discordId, minecraftUsername } = ctx.user;

      if (input.mode !== "set" && input.amount === 0) {
        throw trpcError.badRequest("Amount must be greater than zero");
      }

      try {
        const args = [
          input.id,
          input.amount,
          discordId,
          minecraftUsername,
          input.reason,
        ] as const;

        const balance =
          input.mode === "add"
            ? await balanceRepo.adminGrant(...args)
            : input.mode === "remove"
              ? await balanceRepo.adminDeduct(...args)
              : await balanceRepo.adminSet(...args);

        return { balance };
      } catch (err) {
        if (
          err instanceof Error &&
          err.message.startsWith("Insufficient balance")
        ) {
          throw trpcError.badRequest(
            "The player doesn't have enough balance to remove that much",
          );
        }
        throw err;
      }
    }),
});
