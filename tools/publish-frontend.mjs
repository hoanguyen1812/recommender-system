import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";

import { writeBuildRecord } from "./frontend-build-record.mjs";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const exportFolder = path.join(repositoryRoot, "web", "out");
const publishedFolder = path.join(repositoryRoot, "frontend");

if (!existsSync(path.join(exportFolder, "index.html"))) {
  console.error("web/out/index.html is missing. Run npm run build --prefix web first.");
  process.exit(1);
}

rmSync(publishedFolder, { recursive: true, force: true });
cpSync(exportFolder, publishedFolder, { recursive: true });
writeBuildRecord();
console.log(`Copied ${path.relative(repositoryRoot, exportFolder)} to ${path.relative(repositoryRoot, publishedFolder)}`);
console.log("Wrote web/frontend-build.json");
