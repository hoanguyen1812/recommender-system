import { describe, expect, it, vi } from "vitest";

import { ApiError, apiGet, apiPost, isRetryable, toQueryString } from "@/lib/api/client";
import { recipeDetailSchema } from "@/lib/api/schemas";
import { jsonResponse, recipeDetailFixture } from "@/test/fixtures";

describe("toQueryString", () => {
  it("skips empty values and repeats list values", () => {
    const query = toQueryString({ search: "soup", category: "", page: 2, k: undefined, exclude: ["nuts", "milk"] });
    expect(query).toBe("?search=soup&page=2&exclude=nuts&exclude=milk");
  });

  it("returns an empty string when nothing is set", () => {
    expect(toQueryString({ search: null })).toBe("");
  });
});

describe("isRetryable", () => {
  it("retries server and network failures but not client errors", () => {
    expect(isRetryable(new ApiError(503, "backend_unavailable", "down"))).toBe(true);
    expect(isRetryable(new ApiError(422, "validation_error", "bad"))).toBe(false);
    expect(isRetryable(new TypeError("Failed to fetch"))).toBe(true);
  });
});

describe("apiGet and apiPost", () => {
  it("parse a successful response through the BFF", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(recipeDetailFixture));
    vi.stubGlobal("fetch", fetchMock);
    await expect(apiGet("/recipes/42", recipeDetailSchema)).resolves.toEqual(recipeDetailFixture);
    expect(fetchMock).toHaveBeenCalledWith("/api/recipes/42", expect.objectContaining({ method: "GET" }));
  });

  it("turn an error body into an ApiError with field details", async () => {
    const body = {
      error: {
        code: "validation_error",
        message: "Request validation failed",
        details: [{ field: "ingredients", message: "Field required" }],
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(body, { status: 422 })),
    );
    const failure = apiPost("/recommendations/pantry", {}, recipeDetailSchema);
    await expect(failure).rejects.toMatchObject({
      status: 422,
      code: "validation_error",
      details: [{ field: "ingredients", message: "Field required" }],
    });
  });

  it("report a contract mismatch when the data has the wrong shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ id: "42" })),
    );
    await expect(apiGet("/recipes/42", recipeDetailSchema)).rejects.toMatchObject({ code: "contract_mismatch" });
  });

  it("report an unexpected response when an error has no error body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Bad gateway", { status: 502 })),
    );
    await expect(apiGet("/stats", recipeDetailSchema)).rejects.toBeInstanceOf(ApiError);
  });
});
