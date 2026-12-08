// @vitest-environment node
import { describe, expect, it } from "vitest";

import { IN_MEMORY_DATABASE, openAppDatabase } from "./app-db";
import { knowledgeBaseFromCode, readKnowledgeBase, seedKnowledgeBase } from "./knowledge-base";

describe("knowledge base tables", () => {
  it("hold exactly the ingredient and diet rules the recommender uses", () => {
    const database = openAppDatabase(IN_MEMORY_DATABASE);
    expect(readKnowledgeBase(database)).toEqual(knowledgeBaseFromCode());
  });

  it("are rebuilt, not doubled, when seeded again", () => {
    const database = openAppDatabase(IN_MEMORY_DATABASE);
    seedKnowledgeBase(database);
    expect(readKnowledgeBase(database)).toEqual(knowledgeBaseFromCode());
  });

  it("let a recipe word be looked up by its synonym group", () => {
    const database = openAppDatabase(IN_MEMORY_DATABASE);
    const group = database.$client
      .prepare(
        `select other.term from kb_ingredient_groups term
         join kb_ingredient_groups other
           on other.group_kind = term.group_kind and other.group_number = term.group_number
         where term.group_kind = 'synonym' and term.term = 'courgette'
         order by other.position`,
      )
      .pluck()
      .all();
    expect(group).toEqual(["zucchini", "courgette"]);
  });
});
