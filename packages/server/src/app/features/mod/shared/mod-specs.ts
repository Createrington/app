import currency from "@/app/features/mod/currency/currency.api-spec";
import parties from "@/app/features/mod/parties/parties.api-spec";
import presence from "@/app/features/mod/presence/presence.api-spec";
import trains from "@/app/features/mod/trains/trains.api-spec";
import treasury from "@/app/features/mod/treasury/treasury.api-spec";
import type { ApiModuleSpec } from "./api-spec";

export const MOD_SPECS: readonly ApiModuleSpec[] = [
  currency,
  parties,
  presence,
  trains,
  treasury,
];
