import { z } from "zod";
import { discordId } from "@/utils/zod-schemas";

export const MemberLookupBodySchema = z.object({ discordId });

export type MemberLookupBody = z.infer<typeof MemberLookupBodySchema>;
