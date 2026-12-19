import { existsSync } from "node:fs";
import path from "node:path";

export const repositoryRoot = path.resolve(import.meta.dirname, "..");

export function venvPythonPath() {
  const scriptsFolder = process.platform === "win32" ? "Scripts" : "bin";
  const executable = process.platform === "win32" ? "python.exe" : "python";
  return path.join(repositoryRoot, ".venv", scriptsFolder, executable);
}

export function requireVenvPython() {
  const python = venvPythonPath();
  if (!existsSync(python)) {
    console.error("No Python virtual environment found. Run npm run setup:python first.");
    process.exit(1);
  }
  return python;
}
