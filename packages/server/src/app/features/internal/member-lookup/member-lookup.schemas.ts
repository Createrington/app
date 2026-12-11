import { z } from "zod";

export const MemberLookupBodySchema = z.object({
  discordId: z
    .string({ error: "discordId is required" })
    .regex(/^\d{17,20}$/, "discordId must be a Discord snowflake"),
});

export type MemberLookupBody = z.infer<typeof MemberLookupBodySchema>;
