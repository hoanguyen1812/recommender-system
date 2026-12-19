import { spawn } from "node:child_process";

import { repositoryRoot, requireVenvPython } from "./venv-python.mjs";

const venvPython = requireVenvPython();

const children = [
  spawn(venvPython, ["-m", "flask", "--app", "app", "run", "--debug", "--port", "5000"], {
    cwd: repositoryRoot,
    stdio: "inherit",
  }),
  spawn("npm", ["run", "dev", "--prefix", "web"], { cwd: repositoryRoot, stdio: "inherit", shell: true }),
];

function stopAll() {
  for (const child of children) {
    child.kill();
  }
}

for (const child of children) {
  child.on("exit", (code) => {
    stopAll();
    process.exit(code ?? 0);
  });
}

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
