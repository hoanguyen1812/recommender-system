import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const deployFilesFolder = path.join(sourceRoot, "tools", "deploy-repo");
const defaultTarget = path.resolve(sourceRoot, "..", "recommender-system-deploy");
const buildInfoFile = "BUILD_INFO.json";

const copiedFromSource = [
  "app.py",
  "requirements.txt",
  "recipe_app",
  "frontend",
  "dataset/recipes.sqlite.gz",
  "dataset/manifest.json",
];

const deployOnlyFiles = [
  { from: "README.md", to: "README.md" },
  { from: "gitignore", to: ".gitignore" },
  { from: "gitattributes", to: ".gitattributes" },
  { from: "smoke_check.py", to: "scripts/smoke_check.py" },
];

function fail(message) {
  console.error(message);
  process.exit(1);
}

function isInside(child, parent) {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function checkSourceIsBuilt() {
  const required = ["frontend/index.html", "dataset/recipes.sqlite.gz", "dataset/manifest.json"];
  const missing = required.filter((file) => !existsSync(path.join(sourceRoot, file)));
  if (missing.length > 0) {
    fail(`Missing ${missing.join(", ")}. Run npm run build:frontend and npm run data:export first.`);
  }
}

function prepareTarget(target) {
  if (isInside(target, sourceRoot)) {
    fail(`The deploy folder must be outside the source repo: ${target}`);
  }
  mkdirSync(target, { recursive: true });
  const entries = readdirSync(target).filter((name) => name !== ".git");
  const isEarlierBuild = entries.includes(buildInfoFile);
  if (entries.length > 0 && !isEarlierBuild) {
    fail(`${target} has files that this script did not make. Choose an empty folder.`);
  }
  for (const name of entries) {
    rmSync(path.join(target, name), { recursive: true, force: true });
  }
}

function isRuntimeFile(sourcePath) {
  const name = path.basename(sourcePath);
  return name !== "__pycache__" && !name.endsWith(".pyc");
}

function copyRuntimeFiles(target) {
  for (const relativePath of copiedFromSource) {
    cpSync(path.join(sourceRoot, relativePath), path.join(target, relativePath), {
      recursive: true,
      filter: isRuntimeFile,
    });
  }
  for (const file of deployOnlyFiles) {
    const destination = path.join(target, file.to);
    mkdirSync(path.dirname(destination), { recursive: true });
    cpSync(path.join(deployFilesFolder, file.from), destination);
  }
}

function gitOutput(...args) {
  return execFileSync("git", args, { cwd: sourceRoot, encoding: "utf8" }).trim();
}

function writeBuildInfo(target) {
  const manifest = JSON.parse(readFileSync(path.join(sourceRoot, "dataset", "manifest.json"), "utf8"));
  const uncommittedChanges = gitOutput("status", "--porcelain", "--", ...copiedFromSource).length > 0;
  const buildInfo = {
    sourceRepository: "https://github.com/hoanguyen1812/recommender-system",
    sourceCommit: gitOutput("rev-parse", "HEAD"),
    sourceHadUncommittedChanges: uncommittedChanges,
    datasetSha256: manifest.databaseSha256,
  };
  writeFileSync(path.join(target, buildInfoFile), `${JSON.stringify(buildInfo, null, 2)}\n`);
  return buildInfo;
}

const target = path.resolve(process.argv[2] ?? defaultTarget);
checkSourceIsBuilt();
prepareTarget(target);
copyRuntimeFiles(target);
const buildInfo = writeBuildInfo(target);

console.log(`Deploy folder ready: ${target}`);
console.log(`Built from ${buildInfo.sourceCommit}`);
if (buildInfo.sourceHadUncommittedChanges) {
  console.warn("Warning: the shipped files have uncommitted changes, so this build does not match the commit.");
}
