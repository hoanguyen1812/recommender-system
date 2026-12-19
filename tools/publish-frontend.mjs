import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const exportFolder = path.join(repositoryRoot, "web", "out");
const publishedFolder = path.join(repositoryRoot, "frontend");

if (!existsSync(path.join(exportFolder, "index.html"))) {
  console.error("web/out/index.html is missing. Run npm run build --prefix web first.");
  process.exit(1);
}

rmSync(publishedFolder, { recursive: true, force: true });
cpSync(exportFolder, publishedFolder, { recursive: true });
console.log(`Copied ${path.relative(repositoryRoot, exportFolder)} to ${path.relative(repositoryRoot, publishedFolder)}`);
