import { z } from "zod";

export const EXPECTED_HEADER = [
  "",
  "recipe_id",
  "recipe_description",
  "cook_id",
  "kcal",
  "protein",
  "carbohydrates",
  "fat",
  "duration",
  "preperation_steps",
  "servings",
  "ingredients",
  "avg_rating",
  "recipe_name",
  "recipe_directions",
  "recipe_category_name",
  "ingredients_list",
] as const;

const NUMBER_TEXT = /^-?\d+(\.\d+)?([eE][-+]?\d+)?$/;
const INTEGER_TEXT = /^\d+(\.0+)?$/;

const numberText = z.string().regex(NUMBER_TEXT, "is not a number").transform(Number);
const nutrient = numberText.pipe(z.number().min(0, "is negative"));
const positiveInteger = z
  .string()
  .regex(INTEGER_TEXT, "is not a whole number")
  .transform(Number)
  .pipe(z.number().int().min(1, "is below 1"));
const optionalText = z.string().transform((value) => (value === "" ? null : value));

function optionalNumber<T extends z.ZodType<number, number>>(inner: T) {
  return z.union([z.literal("").transform(() => null), numberText.pipe(inner)]);
}

export const csvRowSchema = z.object({
  "": positiveInteger,
  recipe_id: z.string().min(1, "is empty"),
  recipe_description: z.string(),
  cook_id: optionalText,
  kcal: nutrient,
  protein: nutrient,
  carbohydrates: nutrient,
  fat: nutrient,
  duration: optionalNumber(z.number().positive("is not positive")),
  preperation_steps: positiveInteger,
  servings: positiveInteger,
  ingredients: positiveInteger,
  avg_rating: optionalNumber(z.number().min(1, "is below 1").max(5, "is above 5")),
  recipe_name: z.string().refine((name) => name.trim().length > 0, "is empty"),
  recipe_directions: z.string(),
  recipe_category_name: z.string(),
  ingredients_list: z.string().min(1, "is empty"),
});

export type CsvRow = z.infer<typeof csvRowSchema>;

export function rowToObject(fields: readonly string[]): Record<string, string> {
  return Object.fromEntries(EXPECTED_HEADER.map((column, index) => [column, fields[index]]));
}

export function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${columnLabel(issue.path)}: ${issue.message}`);
}

function columnLabel(issuePath: readonly PropertyKey[]): string {
  if (issuePath.length === 0) {
    return "row";
  }
  return issuePath[0] === "" ? "index column" : String(issuePath[0]);
}
