export type PagePiece = { element: Element; rect: DOMRect };

const MAX_PIECES = 420;
const SKIPPED_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "LINK",
  "META",
  "NOSCRIPT",
  "TEMPLATE",
  "BR",
  "WBR",
]);

function isVisible(element: Element, rect: DOMRect): boolean {
  if (rect.width < 2 || rect.height < 2) return false;
  if (
    rect.bottom < 0 ||
    rect.right < 0 ||
    rect.top > window.innerHeight ||
    rect.left > window.innerWidth
  ) {
    return false;
  }
  const style = getComputedStyle(element);
  if (style.visibility === "hidden" || style.opacity === "0") return false;
  return style.display !== "inline" && style.display !== "contents";
}

function isSkipped(element: Element, keep: HTMLElement): boolean {
  if (SKIPPED_TAGS.has(element.tagName)) return true;
  if (element === keep || keep.contains(element) || element.contains(keep)) {
    return true;
  }
  if (element.closest('[role="img"]')) return true;
  if (element.tagName === "CANVAS" && element.parentElement === document.body) {
    return true;
  }
  return element.parentElement?.closest("svg") != null;
}

export function collectPagePieces(keep: HTMLElement): PagePiece[] {
  const candidates: PagePiece[] = [];
  for (const element of document.body.querySelectorAll("*")) {
    if (isSkipped(element, keep)) continue;
    const rect = element.getBoundingClientRect();
    if (isVisible(element, rect)) candidates.push({ element, rect });
  }

  const chosen = new Set(candidates.map((candidate) => candidate.element));
  const containers = new Set<Element>();
  for (const { element } of candidates) {
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (containers.has(node)) break;
      if (chosen.has(node)) containers.add(node);
    }
  }
  return candidates
    .filter((candidate) => !containers.has(candidate.element))
    .sort((a, b) => b.rect.width * b.rect.height - a.rect.width * a.rect.height)
    .slice(0, MAX_PIECES);
}
