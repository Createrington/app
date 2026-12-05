import { useEffect } from "react";
import { useElementSize } from "@/hooks/use-element-size";
import { cn } from "@/lib/utils";
import { TeamMemberCard } from "./team-member-card";
import { PODIUM } from "@/features/team/data";
import { fx } from "@/features/team/effects/core/fx-layer";
import { stage } from "@/features/team/effects/core/stage";
import { preloadEffectSkins } from "@/features/team/effects/registry";

type PodiumLayout = "row" | "stacked" | "column" | "compact";
type GroupKey = "left" | "center" | "right";

const ROW_MIN_WIDTH = 1130;
const STACKED_MIN_WIDTH = 780;
const COLUMN_MIN_WIDTH = 438;

const TWO_ROWS =
  "grid grid-cols-[auto_auto] items-end justify-center [grid-template-areas:'center_center'_'left_right']";
const THREE_ROWS =
  "grid grid-cols-1 items-end justify-items-center [grid-template-areas:'center'_'left'_'right']";

const SIDE_BY_SIDE: Record<GroupKey, string> = {
  left: "justify-self-end",
  center: "justify-self-center",
  right: "justify-self-start",
};

const LAYOUTS: Record<
  PodiumLayout,
  { stage: string; group: string; align: Record<GroupKey, string> | null }
> = {
  row: {
    stage: "mx-auto flex max-w-[1242px] items-end justify-between",
    group: "contents",
    align: null,
  },
  stacked: {
    stage: cn(TWO_ROWS, "gap-x-6 gap-y-8"),
    group: "flex items-end gap-6",
    align: SIDE_BY_SIDE,
  },
  column: {
    stage: cn(THREE_ROWS, "gap-y-8"),
    group: "flex items-end gap-6",
    align: null,
  },
  compact: {
    stage: cn(THREE_ROWS, "gap-y-4"),
    group: "flex items-end gap-2",
    align: null,
  },
};

const GROUPS = [
  {
    key: "left",
    members: PODIUM.left,
    offset: 0,
    area: "[grid-area:left]",
  },
  {
    key: "center",
    members: PODIUM.center,
    offset: PODIUM.left.length,
    area: "[grid-area:center]",
  },
  {
    key: "right",
    members: PODIUM.right,
    offset: PODIUM.left.length + PODIUM.center.length,
    area: "[grid-area:right]",
  },
] as const;

function layoutFor(width: number): PodiumLayout {
  if (width >= ROW_MIN_WIDTH) return "row";
  if (width >= STACKED_MIN_WIDTH) return "stacked";
  return width >= COLUMN_MIN_WIDTH ? "column" : "compact";
}

export function TeamPodium() {
  const { ref: stageRef, size } = useElementSize<HTMLDivElement>();
  const layout = size ? layoutFor(size.width) : null;

  useEffect(() => {
    stage.root = stageRef.current;
    preloadEffectSkins();
    return () => {
      stage.root = null;
      stage.reset();
      fx.clear();
    };
  }, [stageRef]);

  return (
    <div ref={stageRef}>
      {layout && (
        <div className={LAYOUTS[layout].stage}>
          {GROUPS.map((group) => (
            <div
              key={group.key}
              className={cn(
                LAYOUTS[layout].group,
                group.area,
                LAYOUTS[layout].align?.[group.key],
              )}
            >
              {group.members.map((member, position) => (
                <TeamMemberCard
                  key={member.uuid}
                  member={member}
                  index={group.offset + position}
                  compact={layout === "compact"}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
