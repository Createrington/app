import { router } from "@/trpc/trpc";
import { playersRouter } from "./players";
import { waitlistsRouter } from "./waitlists";
import { metricsRouter } from "./metrics";
import { discordCommandsRouter } from "./discord-commands";
import { publicStructurePacksRouter } from "./structure-packs";
import { publicGalleryRouter } from "./gallery";
import { leaderboardsRouter } from "./leaderboards";

export const publicRouter = router({
  players: playersRouter,
  waitlists: waitlistsRouter,
  metrics: metricsRouter,
  discordCommands: discordCommandsRouter,
  structurePacks: publicStructurePacksRouter,
  gallery: publicGalleryRouter,
  leaderboards: leaderboardsRouter,
});
