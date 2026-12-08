import { describe, expect, it } from "vitest";

import { fridgeResponseSchema } from "@/lib/api/schemas";
import { fridgeRecommendations } from "@/lib/server/preview/fridge";
import { fridgeRequestSchema } from "@/lib/server/preview/requests";
import { saveSearchRequestSchema } from "@/lib/user-data/schemas";

import { DEFAULT_FRIDGE_SETTINGS, fridgeRequestFrom, withSavedSearch } from "./fridge-settings";
import { rankInBucket, searchRequestFrom } from "./use-search-saving";

const settings = {
  ...DEFAULT_FRIDGE_SETTINGS,
  ingredients: ["chicken", "rice", "onion", "garlic", "broccoli"],
  diet: null,
  maxDurationMinutes: 45,
  sort: "quickest" as const,
};

function responseFor() {
  const request = fridgeRequestSchema.parse(fridgeRequestFrom(settings));
  return fridgeResponseSchema.parse(fridgeRecommendations(request));
}

describe("saving a fridge search", () => {
  it("records the fridge, the filters and the number of results", () => {
    const response = responseFor();
    const search = saveSearchRequestSchema.parse(searchRequestFrom(settings, response));
    const { counts } = response;
    expect(search.ingredients).toEqual(settings.ingredients);
    expect(search.filters).toMatchObject({ maxDurationMinutes: 45, sort: "quickest" });
    expect(search.resultCount).toBe(counts.cookNow + counts.almostThere + counts.shoppingNeeded);
  });

  it("restores the same fridge settings from a saved search", () => {
    const search = searchRequestFrom(settings, responseFor());
    expect(withSavedSearch(DEFAULT_FRIDGE_SETTINGS, search)).toEqual(settings);
  });

  it("gives the rank of an opened recipe within its group", () => {
    const response = responseFor();
    const [first, second] = response.buckets.almostThere;
    expect(rankInBucket(response, first)).toBe(1);
    expect(rankInBucket(response, second)).toBe(2);
  });
});
