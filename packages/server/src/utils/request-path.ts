const AMBIGUOUS_PATH = /(?:^|\/)\.{1,2}(?:\/|$)|\/\/|\\|%(?:2e|2f|5c)/i;

export function hasAmbiguousPath(url: string): boolean {
  const end = url.search(/[?#]/);
  return AMBIGUOUS_PATH.test(end === -1 ? url : url.slice(0, end));
}
