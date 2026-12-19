import { currentBuildRecord, readBuildRecord } from "./frontend-build-record.mjs";

const recorded = readBuildRecord();
const current = currentBuildRecord();
const rebuildHint = "Run npm run build:frontend and commit frontend/ with web/frontend-build.json.";

if (recorded === null) {
  console.error(`web/frontend-build.json is missing. ${rebuildHint}`);
  process.exit(1);
}
if (recorded.webSourcesSha256 !== current.webSourcesSha256) {
  console.error(`web/ changed after frontend/ was built. ${rebuildHint}`);
  process.exit(1);
}
if (recorded.frontendSha256 !== current.frontendSha256) {
  console.error(`frontend/ is not the folder that was built. ${rebuildHint}`);
  process.exit(1);
}
console.log("frontend/ was built from the current web/ files.");
