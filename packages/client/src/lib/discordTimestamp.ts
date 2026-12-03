import { pluralize } from "./format";

export const DISCORD_TIMESTAMP_STYLES = [
  { label: "Short Time", style: "t", example: "4:20 PM" },
  { label: "Long Time", style: "T", example: "4:20:30 PM" },
  { label: "Short Date", style: "d", example: "03/25/2026" },
  { label: "Long Date", style: "D", example: "March 25, 2026" },
  { label: "Short Date/Time", style: "f", example: "March 25, 2026 4:20 PM" },
  {
    label: "Long Date/Time",
    style: "F",
    example: "Wednesday, March 25, 2026 4:20 PM",
  },
  { label: "Relative", style: "R", example: "in 5 minutes" },
] as const;

export type DiscordTimestampStyle =
  (typeof DISCORD_TIMESTAMP_STYLES)[number]["style"];

export const DISCORD_TIMESTAMP_PATTERN_SOURCE = "<t:(\\d+)(?::([tTdDfFR]))?>";

const LONG_DATE: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "long",
  day: "numeric",
};

const SHORT_TIME: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

function relative(date: Date): string {
  const diff = date.getTime() - Date.now();
  const seconds = Math.floor(Math.abs(diff) / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const amount =
    days > 0
      ? pluralize(days, "day")
      : hours > 0
        ? pluralize(hours, "hour")
        : minutes > 0
          ? pluralize(minutes, "minute")
          : pluralize(seconds, "second");

  return diff > 0 ? `in ${amount}` : `${amount} ago`;
}

export function formatDiscordTimestamp(
  date: Date,
  style: string = "f",
): string {
  switch (style) {
    case "t":
      return date.toLocaleTimeString([], SHORT_TIME);
    case "T":
      return date.toLocaleTimeString([], { ...SHORT_TIME, second: "2-digit" });
    case "d":
      return date.toLocaleDateString();
    case "D":
      return date.toLocaleDateString([], LONG_DATE);
    case "F":
      return `${date.toLocaleDateString([], { weekday: "long", ...LONG_DATE })} ${date.toLocaleTimeString([], SHORT_TIME)}`;
    case "R":
      return relative(date);
    case "f":
    default:
      return `${date.toLocaleDateString([], LONG_DATE)} ${date.toLocaleTimeString([], SHORT_TIME)}`;
  }
}
