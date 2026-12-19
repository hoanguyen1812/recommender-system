import { spawnSync } from "node:child_process";

import { repositoryRoot, requireVenvPython } from "./venv-python.mjs";

const result = spawnSync(requireVenvPython(), process.argv.slice(2), { cwd: repositoryRoot, stdio: "inherit" });
process.exit(result.status ?? 1);
