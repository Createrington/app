import {
  actionRow,
  container,
  linkButton,
  separator,
  text,
} from "../../component-builder";
import { EmbedColors } from "@/discord/embeds/colors";
import {
  CHANGE_KINDS,
  type ChangeKind,
  type ReleaseSummary,
} from "@/services/app-changelog";
import { formatDate } from "@createrington/shared/format";
import type { ComponentsData } from "@createrington/shared/api/embed";

export interface AppReleaseNotice {
  version: string;
  summary: ReleaseSummary | null;
  changelogUrl: string;
}

type CountGroup = "feature" | "fix" | "other";

const KIND_GROUPS: Record<ChangeKind, CountGroup> = {
  add: "feature",
  fix: "fix",
  security: "fix",
  refactor: "other",
  remove: "other",
  chore: "other",
  tweak: "other",
  change: "other",
};

function counted(count: number, singular: string, plural: string): string {
  return `**${count}** ${count === 1 ? singular : plural}`;
}

function countsLine(counts: ReleaseSummary["counts"]): string {
  const totals: Record<CountGroup, number> = { feature: 0, fix: 0, other: 0 };
  for (const kind of CHANGE_KINDS) totals[KIND_GROUPS[kind]] += counts[kind];

  const parts: string[] = [];
  if (totals.feature > 0) {
    parts.push(counted(totals.feature, "feature", "features"));
  }
  if (totals.fix > 0) parts.push(counted(totals.fix, "fix", "fixes"));
  if (totals.other > 0) {
    parts.push(
      parts.length > 0
        ? counted(totals.other, "other change", "other changes")
        : counted(totals.other, "change", "changes"),
    );
  }

  const last = parts.pop();
  if (!last) return "";
  return parts.length > 0 ? `${parts.join(", ")} and ${last}` : last;
}

export const AppReleaseComponentPresets = {
  live(data: AppReleaseNotice): ComponentsData {
    const lines = [`### App v${data.version} is live`];

    if (data.summary) {
      lines.push(`-# Released ${formatDate(data.summary.date)}`);
      const counts = countsLine(data.summary.counts);
      if (counts) lines.push(counts);
    }

    return {
      components: [
        container(
          [
            text(lines.join("\n")),
            separator(),
            actionRow([linkButton("View changelog", data.changelogUrl)]),
          ],
          { accentColor: EmbedColors.Success },
        ),
      ],
    };
  },
};
