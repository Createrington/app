import { RE2JS, RE2JSSyntaxException } from "re2js";
import { BadRequestError } from "@/errors";
import type { FaqMatchMode } from "@createrington/shared/faq";

const MAX_PROGRAM_SIZE = 1000;

export type FaqMatcher = (text: string) => boolean;

export function compileFaqPattern(
  matchMode: FaqMatchMode,
  pattern: string,
): FaqMatcher {
  return matchMode === "regex"
    ? compileRegex(pattern)
    : compileKeywords(pattern);
}

function compileRegex(pattern: string): FaqMatcher {
  const regex = parseRegex(pattern);
  if (regex.programSize() > MAX_PROGRAM_SIZE) {
    throw new BadRequestError(
      "Regex pattern is too complex, use smaller repeat counts",
    );
  }
  return (text) => regex.test(text);
}

function parseRegex(pattern: string): RE2JS {
  try {
    return RE2JS.compile(pattern, RE2JS.CASE_INSENSITIVE);
  } catch (error) {
    if (!(error instanceof RE2JSSyntaxException)) throw error;
    throw new BadRequestError(
      `Invalid regex pattern: ${error.getDescription()}`,
    );
  }
}

function compileKeywords(keywords: string): FaqMatcher {
  const words = keywords
    .split(",")
    .map((word) => word.trim())
    .filter(Boolean)
    .map(escapeRegex);

  if (words.length === 0) {
    throw new BadRequestError(
      "Keywords must contain at least one keyword (comma-separated)",
    );
  }

  const regex = new RegExp(`(?:${words.join("|")})`, "i");
  return (text) => regex.test(text);
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
