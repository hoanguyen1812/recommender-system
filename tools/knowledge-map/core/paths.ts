import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url));
export const TOOL_DIRECTORY = fileURLToPath(new URL("..", import.meta.url));
export const COURSE_MAP_DIRECTORY = join(REPO_ROOT, "docs", "course-map");
export const SCREENSHOT_DIRECTORY = join(COURSE_MAP_DIRECTORY, "screenshots");
