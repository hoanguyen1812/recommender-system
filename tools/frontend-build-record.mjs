import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const frontendFolder = path.join(repositoryRoot, "frontend");
const recordFile = path.join(repositoryRoot, "web", "frontend-build.json");

const webFilesThatDoNotChangeTheBuild = [
  /^web\/(README|AGENTS)\.md$/,
  /^web\/\.(env\.example|gitignore|prettierignore|prettierrc\.json)$/,
  /^web\/(eslint\.config\.mjs|playwright\.config\.ts|vitest\.config\.mts|vitest\.setup\.ts)$/,
  /^web\/(e2e|scripts|src\/test)\//,
  /\.test\.tsx?$/,
  /^web\/frontend-build\.json$/,
];

function changesTheBuild(file) {
  return !webFilesThatDoNotChangeTheBuild.some((pattern) => pattern.test(file));
}

function listWebSourceFiles() {
  const output = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", "web"], {
    cwd: repositoryRoot,
    encoding: "utf8",
  });
  return output
    .split("\0")
    .filter((file) => file.length > 0 && changesTheBuild(file))
    .filter((file) => existsSync(path.join(repositoryRoot, file)));
}

function listFrontendFiles() {
  if (!existsSync(frontendFolder)) {
    return [];
  }
  return readdirSync(frontendFolder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(repositoryRoot, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
}

function withUnixLineEndings(content) {
  const isBinary = content.includes(0);
  if (isBinary) {
    return content;
  }
  return Buffer.from(content.toString("utf8").replaceAll("\r\n", "\n"), "utf8");
}

function hashFiles(files) {
  const hash = createHash("sha256");
  for (const file of [...files].sort()) {
    hash.update(file);
    hash.update("\0");
    hash.update(withUnixLineEndings(readFileSync(path.join(repositoryRoot, file))));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export function currentBuildRecord() {
  return {
    webSourcesSha256: hashFiles(listWebSourceFiles()),
    frontendSha256: hashFiles(listFrontendFiles()),
  };
}

export function readBuildRecord() {
  if (!existsSync(recordFile)) {
    return null;
  }
  return JSON.parse(readFileSync(recordFile, "utf8"));
}

export function writeBuildRecord() {
  writeFileSync(recordFile, `${JSON.stringify(currentBuildRecord(), null, 2)}\n`);
}
