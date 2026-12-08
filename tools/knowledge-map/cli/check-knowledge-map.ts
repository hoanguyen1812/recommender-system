import { KNOWLEDGE_MAP } from "../knowledge-map.ts";
import { createCodebaseProbe } from "../core/codebase-probe.ts";
import { REPO_ROOT } from "../core/paths.ts";
import { coverageReport, validateKnowledgeMap } from "../core/validate.ts";

const issues = validateKnowledgeMap(KNOWLEDGE_MAP, createCodebaseProbe(REPO_ROOT));

console.log(coverageReport(KNOWLEDGE_MAP).join("\n"));
console.log("");

if (issues.length > 0) {
  console.error(`Knowledge map check failed with ${issues.length} problem(s):`);
  for (const issue of issues) {
    console.error(`  - ${issue}`);
  }
  process.exit(1);
}

console.log("Knowledge map check passed.");
