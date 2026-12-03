import { presenceOf, type ServerPresence } from "@/components/presence";
import { useServerData } from "./use-server-data";

export function useServerPresence(serverId: number) {
  const { getServer, loading } = useServerData();
  const server = getServer(serverId);

  const presence: ServerPresence | null = server
    ? presenceOf(server)
    : loading
      ? null
      : "unavailable";

  return { server, presence };
}
