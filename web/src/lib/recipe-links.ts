export const RECIPE_PAGE_PATH = "/recipes/view";

export function recipeHref(id: number | string): string {
  return `${RECIPE_PAGE_PATH}?id=${encodeURIComponent(String(id))}`;
}
