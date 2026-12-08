import { asc } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import {
  DEFAULT_PANTRY_STAPLES,
  ENCODING_FIXES,
  INGREDIENT_FAMILIES,
  IRREGULAR_PLURALS,
  PREPARATION_WORDS,
  SYNONYM_GROUPS,
  UNIT_WORDS,
  WORDS_ENDING_IN_S,
} from "@/lib/ingredients/rules";
import { NOT_VEGAN_WORDS, NOT_VEGETARIAN_WORDS, PLANT_BASED_EXCEPTIONS } from "@/lib/server/preview/fridge-config";

import { kbIngredientGroups, kbWordLists, kbWordMappings } from "./app-schema";

export type GroupKind = "synonym" | "family";

export interface KnowledgeBase {
  wordLists: Record<string, string[]>;
  wordMappings: Record<string, [string, string][]>;
  ingredientGroups: Record<GroupKind, string[][]>;
}

export function knowledgeBaseFromCode(): KnowledgeBase {
  return {
    wordLists: {
      unit_words: [...UNIT_WORDS],
      preparation_words: [...PREPARATION_WORDS],
      words_ending_in_s: [...WORDS_ENDING_IN_S],
      default_pantry_staples: [...DEFAULT_PANTRY_STAPLES],
      not_vegetarian_words: [...NOT_VEGETARIAN_WORDS],
      not_vegan_words: [...NOT_VEGAN_WORDS],
      plant_based_exceptions: [...PLANT_BASED_EXCEPTIONS],
    },
    wordMappings: {
      encoding_fixes: ENCODING_FIXES.map(([from, to]) => [from, to]),
      irregular_plurals: [...IRREGULAR_PLURALS.entries()],
    },
    ingredientGroups: {
      synonym: SYNONYM_GROUPS.map((group) => [...group]),
      family: INGREDIENT_FAMILIES.map((group) => [...group]),
    },
  };
}

type AnyDatabase = BetterSQLite3Database<Record<string, unknown>>;

function wordListRows(knowledge: KnowledgeBase) {
  return Object.entries(knowledge.wordLists).flatMap(([listName, words]) =>
    words.map((word, position) => ({ listName, position, word })),
  );
}

function wordMappingRows(knowledge: KnowledgeBase) {
  return Object.entries(knowledge.wordMappings).flatMap(([mappingName, pairs]) =>
    pairs.map(([fromText, toText], position) => ({ mappingName, position, fromText, toText })),
  );
}

function ingredientGroupRows(knowledge: KnowledgeBase) {
  return (Object.entries(knowledge.ingredientGroups) as [GroupKind, string[][]][]).flatMap(([groupKind, groups]) =>
    groups.flatMap((terms, groupNumber) => terms.map((term, position) => ({ groupKind, groupNumber, position, term }))),
  );
}

export function seedKnowledgeBase(database: AnyDatabase, knowledge: KnowledgeBase = knowledgeBaseFromCode()): void {
  database.transaction((transaction) => {
    transaction.delete(kbWordLists).run();
    transaction.delete(kbWordMappings).run();
    transaction.delete(kbIngredientGroups).run();
    transaction.insert(kbWordLists).values(wordListRows(knowledge)).run();
    transaction.insert(kbWordMappings).values(wordMappingRows(knowledge)).run();
    transaction.insert(kbIngredientGroups).values(ingredientGroupRows(knowledge)).run();
  });
}

function appendTo<T>(record: Record<string, T[]>, key: string, value: T): void {
  record[key] ??= [];
  record[key].push(value);
}

export function readKnowledgeBase(database: AnyDatabase): KnowledgeBase {
  const knowledge: KnowledgeBase = { wordLists: {}, wordMappings: {}, ingredientGroups: { synonym: [], family: [] } };
  const lists = database.select().from(kbWordLists).orderBy(asc(kbWordLists.listName), asc(kbWordLists.position)).all();
  for (const row of lists) {
    appendTo(knowledge.wordLists, row.listName, row.word);
  }
  const mappings = database
    .select()
    .from(kbWordMappings)
    .orderBy(asc(kbWordMappings.mappingName), asc(kbWordMappings.position))
    .all();
  for (const row of mappings) {
    appendTo(knowledge.wordMappings, row.mappingName, [row.fromText, row.toText]);
  }
  const groups = database
    .select()
    .from(kbIngredientGroups)
    .orderBy(asc(kbIngredientGroups.groupKind), asc(kbIngredientGroups.groupNumber), asc(kbIngredientGroups.position))
    .all();
  for (const row of groups) {
    const kindGroups = knowledge.ingredientGroups[row.groupKind as GroupKind];
    kindGroups[row.groupNumber] ??= [];
    kindGroups[row.groupNumber].push(row.term);
  }
  return knowledge;
}
