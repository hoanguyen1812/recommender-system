import { readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { datasetDatabasePath } from "../../src/lib/server/data/paths.ts";
import { MAX_PLAUSIBLE_DURATION_MINUTES } from "./cleaning.ts";
import { fileSha256, readRecipesCsv, type CleanRecipe, type CsvReadResult } from "./read-csv.ts";
import { rebuildDatasetTables, type WriteSummary } from "./write-database.ts";

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const DEFAULT_CSV_PATH = path.join(REPOSITORY_ROOT, "Requirements", "all_recipe.csv");
const SAMPLE_IDS_FILE = path.join(import.meta.dirname, "preview-sample-ids.json");
const ALLOW_REJECTS_FLAG = "--allow-rejects";
const MAX_REJECTIONS_PRINTED = 20;

interface ImportSettings {
  csvPath: string;
  databasePath: string;
  reportPath: string;
  allowRejects: boolean;
}

function importSettings(): ImportSettings {
  const databasePath = datasetDatabasePath();
  return {
    csvPath: path.resolve(process.env.RECSYS_SOURCE_CSV ?? DEFAULT_CSV_PATH),
    databasePath,
    reportPath: path.join(path.dirname(databasePath), "import-report.json"),
    allowRejects: process.argv.includes(ALLOW_REJECTS_FLAG),
  };
}

function readSampleIds(): number[] {
  return JSON.parse(readFileSync(SAMPLE_IDS_FILE, "utf8")) as number[];
}

function countWhere(recipes: readonly CleanRecipe[], test: (recipe: CleanRecipe) => boolean): number {
  return recipes.filter(test).length;
}

function dataProfile(recipes: readonly CleanRecipe[]) {
  return {
    recipesWithMergedIngredientEntries: countWhere(recipes, (recipe) => recipe.mergedIngredientEntries > 0),
    mergedIngredientEntries: recipes.reduce((total, recipe) => total + recipe.mergedIngredientEntries, 0),
    durationOverLimitTreatedAsUnknown: countWhere(
      recipes,
      (recipe) => recipe.durationMinutesRaw !== null && recipe.durationMinutesRaw > MAX_PLAUSIBLE_DURATION_MINUTES,
    ),
    missingDuration: countWhere(recipes, (recipe) => recipe.durationMinutesRaw === null),
    missingRating: countWhere(recipes, (recipe) => recipe.avgRating === null),
    missingAuthor: countWhere(recipes, (recipe) => recipe.authorUrl === null),
    recipesWithoutDirections: countWhere(recipes, (recipe) => recipe.directions.length === 0),
    categories: Object.fromEntries(
      [...Map.groupBy(recipes, (recipe) => recipe.category)].map(([category, members]) => [category, members.length]),
    ),
  };
}

function previewSampleCheck(recipes: readonly CleanRecipe[], sampleIds: readonly number[]) {
  const importedIds = new Set(recipes.map((recipe) => recipe.id));
  const missing = sampleIds.filter((id) => !importedIds.has(id));
  return { expected: sampleIds.length, found: sampleIds.length - missing.length, missing };
}

interface ReportInput {
  settings: ImportSettings;
  startedAt: Date;
  sourceSha256: string;
  csv: CsvReadResult;
  sampleIds: readonly number[];
}

function buildReport(input: ReportInput, summary: WriteSummary | null, finishedAt: Date) {
  const { settings, csv } = input;
  return {
    startedAt: input.startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationSeconds: (finishedAt.getTime() - input.startedAt.getTime()) / 1000,
    database: settings.databasePath,
    committed: summary !== null,
    files: [
      {
        file: settings.csvPath,
        bytes: statSync(settings.csvPath).size,
        sha256: input.sourceSha256,
        rowsRead: csv.rowsRead,
        rowsImported: csv.recipes.length,
        rowsRejected: csv.rejections.length,
        rejections: csv.rejections,
      },
    ],
    profile: dataProfile(csv.recipes),
    previewSample: previewSampleCheck(csv.recipes, input.sampleIds),
    tableCounts: summary?.tableCounts ?? null,
  };
}

type ImportReport = ReturnType<typeof buildReport>;

function printSummary(report: ImportReport): void {
  const [file] = report.files;
  console.log(`Read ${file.rowsRead} rows from ${file.file}`);
  console.log(`Imported ${file.rowsImported}, rejected ${file.rowsRejected}`);
  for (const rejection of file.rejections.slice(0, MAX_REJECTIONS_PRINTED)) {
    console.log(`  line ${rejection.line} (id ${rejection.recipeId ?? "?"}): ${rejection.reasons.join("; ")}`);
  }
  if (file.rejections.length > MAX_REJECTIONS_PRINTED) {
    console.log(`  …and ${file.rejections.length - MAX_REJECTIONS_PRINTED} more in the report`);
  }
  console.log(
    `Merged ${report.profile.mergedIngredientEntries} duplicate or blank ingredient entries in ${report.profile.recipesWithMergedIngredientEntries} recipes`,
  );
  console.log(`Preview sample: ${report.previewSample.found} of ${report.previewSample.expected} recipes found`);
  if (report.tableCounts) {
    for (const [table, count] of Object.entries(report.tableCounts)) {
      console.log(`  ${table}: ${count}`);
    }
  }
  console.log(`${report.committed ? "Wrote" : "Did not change"} ${report.database} in ${report.durationSeconds} s`);
}

function writeReport(reportPath: string, report: ImportReport): void {
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Report: ${reportPath}`);
}

function blockingProblem(input: ReportInput, report: ImportReport): string | null {
  if (report.previewSample.missing.length > 0) {
    return `the preview sample needs recipes that were not imported: ${report.previewSample.missing.join(", ")}`;
  }
  if (input.csv.rejections.length > 0 && !input.settings.allowRejects) {
    return `${input.csv.rejections.length} rows were rejected; fix them or run again with ${ALLOW_REJECTS_FLAG}`;
  }
  return null;
}

async function main(): Promise<void> {
  const settings = importSettings();
  const startedAt = new Date();
  const [csv, sourceSha256] = await Promise.all([readRecipesCsv(settings.csvPath), fileSha256(settings.csvPath)]);
  const input: ReportInput = { settings, startedAt, sourceSha256, csv, sampleIds: readSampleIds() };
  const unwritten = buildReport(input, null, new Date());
  const problem = blockingProblem(input, unwritten);
  if (problem) {
    printSummary(unwritten);
    writeReport(settings.reportPath, unwritten);
    console.error(`Import stopped: ${problem}.`);
    process.exitCode = 1;
    return;
  }
  let report = unwritten;
  rebuildDatasetTables(settings.databasePath, {
    recipes: csv.recipes,
    sampleIds: input.sampleIds,
    importRun: (summary) => {
      report = buildReport(input, summary, new Date());
      return {
        startedAt: report.startedAt,
        finishedAt: report.finishedAt,
        sourcePath: settings.csvPath,
        sourceSha256,
        rowsRead: csv.rowsRead,
        rowsImported: csv.recipes.length,
        rowsRejected: csv.rejections.length,
        mergedIngredientEntries: report.profile.mergedIngredientEntries,
        report: JSON.stringify(report),
      };
    },
  });
  printSummary(report);
  writeReport(settings.reportPath, report);
}

await main();
