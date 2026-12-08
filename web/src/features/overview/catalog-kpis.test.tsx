import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CatalogKpis, kpisFrom } from "@/features/overview/catalog-kpis";
import { catalogStatsFixture, jsonResponse } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

describe("kpisFrom", () => {
  it("formats counts, shares and durations for display", () => {
    const kpis = Object.fromEntries(kpisFrom(catalogStatsFixture).map((kpi) => [kpi.label, kpi]));
    expect(kpis.Recipes.value).toBe("58,424");
    expect(kpis["Average rating"].value).toBe("4.3 / 5");
    expect(kpis["Average rating"].hint).toBe("80% of recipes have a rating");
    expect(kpis["Typical cooking time"].value).toBe("45 min");
  });
});

describe("CatalogKpis", () => {
  it("shows the KPIs once the stats load", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(catalogStatsFixture)),
    );
    renderWithProviders(<CatalogKpis />);
    expect(await screen.findByText("58,424")).toBeInTheDocument();
    expect(screen.getByText("174 kcal")).toBeInTheDocument();
  });

  it("shows a friendly error message and loads the stats on retry", async () => {
    const body = { error: { code: "backend_unavailable", message: "The recommendation service is not reachable." } };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(body, { status: 503 }))
      .mockResolvedValueOnce(jsonResponse(catalogStatsFixture));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<CatalogKpis />);
    expect(await screen.findByRole("alert")).toHaveTextContent("We can't reach the recipe service right now.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("58,424")).toBeInTheDocument();
  });
});
