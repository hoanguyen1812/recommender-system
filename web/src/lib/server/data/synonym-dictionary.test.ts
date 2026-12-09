// @vitest-environment node
import Database from "better-sqlite3";
import { afterAll, describe, expect, it } from "vitest";

import { SYNONYM_GROUPS } from "@/lib/ingredients/rules";

import { datasetDatabasePath } from "./paths";

const database = new Database(datasetDatabasePath(), { readonly: true, fileMustExist: true });

afterAll(() => {
  database.close();
});

function canonicalNameOf(term: string): string | undefined {
  return database
    .prepare(
      `select ingredient.name from dataset_ingredient_aliases alias
       join dataset_ingredients ingredient on ingredient.id = alias.ingredient_id
       where alias.alias_name = ?`,
    )
    .pluck()
    .get(term) as string | undefined;
}

function termsLeavingTheirGroup(group: readonly string[]): string[] {
  return group.flatMap((term) => {
    const canonical = canonicalNameOf(term);
    if (canonical === undefined || group.includes(canonical)) {
      return [];
    }
    return [`${term} -> ${canonical}`];
  });
}

describe("knowledge base synonym groups and the dataset dictionary", () => {
  it.each(SYNONYM_GROUPS.map((group) => [group[0], group] as const))(
    "the %s group keeps every name the dictionary maps inside the group",
    (_head, group) => {
      expect(termsLeavingTheirGroup(group)).toEqual([]);
    },
  );
});
