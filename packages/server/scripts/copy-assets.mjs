import { cpSync, globSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const sourceRoot = path.join(serverRoot, "src");
const targetRoot = path.resolve(
  serverRoot,
  process.argv[2] ?? "dist/server/src",
);

const EXTENSIONS = ["html", "png", "jpg", "svg", "json", "woff2", "webp"];
const EXCLUDE = ["tests/**", "scripts/**"];

const files = globSync(`**/*.{${EXTENSIONS.join(",")}}`, {
  cwd: sourceRoot,
  exclude: EXCLUDE,
});

for (const file of files) {
  cpSync(path.join(sourceRoot, file), path.join(targetRoot, file));
}

console.log(
  `Copied ${files.length} assets to ${path.relative(serverRoot, targetRoot)}`,
);
