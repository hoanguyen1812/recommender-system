import { readFileSync } from "node:fs";
import path from "node:path";

const MAIN = "Main";
const SIDE = "Side";
const OTHER = "Other";

interface CategoryKeywordFile {
  categoryKeywords: Record<string, string[]>;
  mainProteinKeywords: string[];
}

interface CategoryPattern {
  category: string;
  pattern: RegExp;
}

interface KeywordMatch {
  category: string;
  endPosition: number;
  length: number;
}

const KEYWORD_FILE = path.join(import.meta.dirname, "category-keywords.json");
const DISH_HEAD_SEPARATOR = / (?:with|in|on|over) /;

function readKeywordFile(): CategoryKeywordFile {
  return JSON.parse(readFileSync(KEYWORD_FILE, "utf8")) as CategoryKeywordFile;
}

function escapeForPattern(keyword: string): string {
  return keyword.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
}

function keywordPattern(keyword: string): RegExp {
  return new RegExp(`(?<![a-z'])${escapeForPattern(keyword)}(?:s|es)?(?![a-z])`, "g");
}

const keywordFile = readKeywordFile();

const CATEGORY_PATTERNS: CategoryPattern[] = Object.entries(keywordFile.categoryKeywords).flatMap(
  ([category, keywords]) => keywords.map((keyword) => ({ category, pattern: keywordPattern(keyword) })),
);

const PROTEIN_PATTERNS = keywordFile.mainProteinKeywords.map(keywordPattern);

function dishHead(name: string): string {
  return name.toLowerCase().split(DISH_HEAD_SEPARATOR)[0];
}

function isLaterOrLonger(candidate: KeywordMatch, best: KeywordMatch | null): boolean {
  if (best === null) {
    return true;
  }
  if (candidate.endPosition !== best.endPosition) {
    return candidate.endPosition > best.endPosition;
  }
  return candidate.length > best.length;
}

function lastKeywordMatch(head: string): KeywordMatch | null {
  let best: KeywordMatch | null = null;
  for (const { category, pattern } of CATEGORY_PATTERNS) {
    for (const match of head.matchAll(pattern)) {
      const candidate = { category, endPosition: match.index + match[0].length, length: match[0].length };
      if (isLaterOrLonger(candidate, best)) {
        best = candidate;
      }
    }
  }
  return best;
}

function mentionsMainProtein(head: string): boolean {
  return PROTEIN_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(head);
  });
}

export function deriveCategory(name: string): string {
  const head = dishHead(name);
  const match = lastKeywordMatch(head);
  if (match === null) {
    return OTHER;
  }
  if (match.category === SIDE && mentionsMainProtein(head)) {
    return MAIN;
  }
  return match.category;
}
