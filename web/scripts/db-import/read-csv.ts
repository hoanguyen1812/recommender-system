import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

import { parse } from "csv-parse";

import { cleanDuration, cleanIngredients, cleanName, splitDirections, stripWrappingQuotes } from "./cleaning.ts";
import { deriveCategory } from "./categories.ts";
import { csvRowSchema, describeIssues, EXPECTED_HEADER, rowToObject, type CsvRow } from "./csv-row.ts";

export interface CleanRecipe {
  id: number;
  url: string;
  name: string;
  nameRaw: string;
  nameLower: string;
  description: string;
  descriptionRaw: string;
  directions: string[];
  directionsRaw: string;
  ingredients: string[];
  ingredientRawNames: string[];
  ingredientsListRaw: string;
  mergedIngredientEntries: number;
  category: string;
  sourceCategory: string;
  authorUrl: string | null;
  kcal: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  durationMinutes: number | null;
  durationMinutesRaw: number | null;
  preparationSteps: number;
  servings: number;
  ingredientCountRaw: number;
  avgRating: number | null;
}

export interface Rejection {
  line: number;
  recipeId: string | null;
  reasons: string[];
}

export interface CsvReadResult {
  rowsRead: number;
  recipes: CleanRecipe[];
  rejections: Rejection[];
}

function sameHeader(fields: readonly string[]): boolean {
  return fields.length === EXPECTED_HEADER.length && EXPECTED_HEADER.every((column, index) => fields[index] === column);
}

function cleanRow(row: CsvRow): CleanRecipe {
  const name = cleanName(row.recipe_name);
  const ingredients = cleanIngredients(row.ingredients_list);
  return {
    id: row[""],
    url: row.recipe_id,
    name,
    nameRaw: row.recipe_name,
    nameLower: name.toLowerCase(),
    description: stripWrappingQuotes(row.recipe_description),
    descriptionRaw: row.recipe_description,
    directions: splitDirections(row.recipe_directions),
    directionsRaw: row.recipe_directions,
    ingredients: ingredients.names,
    ingredientRawNames: ingredients.rawNames,
    ingredientsListRaw: row.ingredients_list,
    mergedIngredientEntries: ingredients.mergedEntries,
    category: deriveCategory(name),
    sourceCategory: row.recipe_category_name,
    authorUrl: row.cook_id,
    kcal: row.kcal,
    protein: row.protein,
    carbohydrates: row.carbohydrates,
    fat: row.fat,
    durationMinutes: cleanDuration(row.duration),
    durationMinutesRaw: row.duration,
    preparationSteps: row.preperation_steps,
    servings: row.servings,
    ingredientCountRaw: row.ingredients,
    avgRating: row.avg_rating,
  };
}

function cleaningProblems(recipe: CleanRecipe): string[] {
  const problems: string[] = [];
  if (recipe.ingredients.length === 0) {
    problems.push("ingredients_list: has no ingredient names");
  }
  if (recipe.name.length === 0) {
    problems.push("recipe_name: is empty after cleaning");
  }
  return problems;
}

class RecipeCollector {
  readonly recipes: CleanRecipe[] = [];
  readonly rejections: Rejection[] = [];
  private readonly seenIds = new Set<number>();
  private readonly seenUrls = new Set<string>();

  reject(line: number, recipeId: string | null, reasons: string[]): void {
    this.rejections.push({ line, recipeId, reasons });
  }

  add(line: number, fields: readonly string[]): void {
    const rawId = fields[0] ?? null;
    if (fields.length !== EXPECTED_HEADER.length) {
      this.reject(line, rawId, [`row: has ${fields.length} fields, expected ${EXPECTED_HEADER.length}`]);
      return;
    }
    const parsed = csvRowSchema.safeParse(rowToObject(fields));
    if (!parsed.success) {
      this.reject(line, rawId, describeIssues(parsed.error));
      return;
    }
    let recipe: CleanRecipe;
    try {
      recipe = cleanRow(parsed.data);
    } catch (error) {
      this.reject(line, rawId, [`ingredients_list: ${(error as Error).message}`]);
      return;
    }
    const problems = [...cleaningProblems(recipe), ...this.duplicateProblems(recipe)];
    if (problems.length > 0) {
      this.reject(line, rawId, problems);
      return;
    }
    this.seenIds.add(recipe.id);
    this.seenUrls.add(recipe.url);
    this.recipes.push(recipe);
  }

  private duplicateProblems(recipe: CleanRecipe): string[] {
    const problems: string[] = [];
    if (this.seenIds.has(recipe.id)) {
      problems.push(`index column: id ${recipe.id} appears on an earlier line`);
    }
    if (this.seenUrls.has(recipe.url)) {
      problems.push(`recipe_id: ${recipe.url} appears on an earlier line`);
    }
    return problems;
  }
}

export async function readRecipesCsv(csvPath: string): Promise<CsvReadResult> {
  const parser = createReadStream(csvPath).pipe(
    parse({ bom: true, relax_column_count: true, info: true, skip_empty_lines: true }),
  );
  const collector = new RecipeCollector();
  let rowsRead = 0;
  let headerChecked = false;
  for await (const { record, info } of parser as AsyncIterable<{ record: string[]; info: { lines: number } }>) {
    if (!headerChecked) {
      if (!sameHeader(record)) {
        throw new Error(`Unexpected CSV header: ${record.join(", ")}`);
      }
      headerChecked = true;
      continue;
    }
    rowsRead += 1;
    collector.add(info.lines, record);
  }
  return { rowsRead, recipes: collector.recipes, rejections: collector.rejections };
}

export async function fileSha256(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk as Buffer);
  }
  return hash.digest("hex");
}
