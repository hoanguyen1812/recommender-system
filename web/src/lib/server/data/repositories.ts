import { datasetConnection, type DatasetStatus } from "./db";
import { SqliteIngredientRepository, type IngredientRepository } from "./ingredient-repository";
import { SqliteRecipeRepository, type RecipeRepository } from "./recipe-repository";
import { SqliteStatsRepository, type StatsRepository } from "./stats-repository";

export interface DatasetRepositories {
  recipes: RecipeRepository;
  ingredients: IngredientRepository;
  stats: StatsRepository;
}

export interface DatasetAccess {
  status: DatasetStatus;
  repositories: DatasetRepositories | null;
}

export function datasetAccess(): DatasetAccess {
  const { status, database } = datasetConnection();
  if (!database) {
    return { status, repositories: null };
  }
  return {
    status,
    repositories: {
      recipes: new SqliteRecipeRepository(database),
      ingredients: new SqliteIngredientRepository(database),
      stats: new SqliteStatsRepository(database),
    },
  };
}
