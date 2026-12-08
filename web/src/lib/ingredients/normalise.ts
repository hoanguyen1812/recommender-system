import { ENCODING_FIXES, IRREGULAR_PLURALS, PREPARATION_WORDS, UNIT_WORDS, WORDS_ENDING_IN_S } from "./rules";

const LIST_SEPARATOR = /[,;\n\r]+/;
const QUANTITY_WORD = /^(\d+([./]\d+)?|[½¼¾⅓⅔⅛]|\d+[½¼¾⅓⅔⅛])$/;
const KEEP_CHARACTERS = /[^a-z0-9 '%-]/g;

export function lowerCaseAndTrim(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function fixEncoding(text: string): string {
  return ENCODING_FIXES.reduce((fixed, [broken, replacement]) => fixed.replaceAll(broken, replacement), text);
}

export function cleanIngredientText(text: string): string {
  const cleaned = fixEncoding(lowerCaseAndTrim(text)).replace(KEEP_CHARACTERS, " ");
  return lowerCaseAndTrim(cleaned);
}

function isQuantityOrPreparation(word: string): boolean {
  return QUANTITY_WORD.test(word) || UNIT_WORDS.has(word) || PREPARATION_WORDS.has(word);
}

export function withoutQuantities(text: string): string {
  const words = cleanIngredientText(text).split(" ");
  const kept = words.filter((word) => !isQuantityOrPreparation(word));
  return kept.length > 0 ? kept.join(" ") : words.join(" ");
}

function singularWord(word: string): string {
  const irregular = IRREGULAR_PLURALS.get(word);
  if (irregular) {
    return irregular;
  }
  if (WORDS_ENDING_IN_S.has(word) || word.length <= 3) {
    return word;
  }
  if (word.endsWith("ies")) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith("oes")) {
    return word.slice(0, -2);
  }
  if (/(ch|sh|x|ss)es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && !/(ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

export function singularise(text: string): string {
  const words = text.split(" ");
  const last = words.pop() ?? "";
  return [...words, singularWord(last)].join(" ");
}

export function normaliseIngredient(text: string): string {
  return singularise(withoutQuantities(text));
}

export function ingredientCandidates(text: string): string[] {
  const lowered = cleanIngredientText(text);
  const stripped = withoutQuantities(text);
  return [...new Set([lowered, singularise(lowered), stripped, singularise(stripped)])].filter(Boolean);
}

export function splitIngredientList(text: string): string[] {
  const parts = text.split(LIST_SEPARATOR).map(lowerCaseAndTrim);
  return [...new Set(parts.filter((part) => part.length > 0))];
}

export function looksLikeList(text: string): boolean {
  return LIST_SEPARATOR.test(text);
}
