import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WeeklyPlanner } from "@/features/planner/weekly-planner";
import type { WeeklyPlanRequest } from "@/lib/api/requests";
import { catalogResponse, stubApi } from "@/test/api-stub";
import { emptyWeeklyPlanFixture, jsonResponse, weeklyPlanFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";
import { USER_DATA_KEY_PREFIX } from "@/lib/user-data/local-store";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

const USER_DATA_KEY = `${USER_DATA_KEY_PREFIX}user`;

afterEach(() => window.localStorage.clear());

function stubPlanner() {
  return stubApi((call) => catalogResponse(call) ?? jsonResponse(weeklyPlanFixture));
}

describe("WeeklyPlanner", () => {
  it("starts on the busy weekday preset, offers a change when nothing fits and plans again once it is applied", async () => {
    const calls = stubApi((call) => {
      const catalog = catalogResponse(call);
      if (catalog) {
        return catalog;
      }
      const request = call.body as WeeklyPlanRequest;
      return jsonResponse(request.constraints?.maxDurationMinutes === 45 ? weeklyPlanFixture : emptyWeeklyPlanFixture);
    });
    const user = userEvent.setup();
    renderWithProviders(<WeeklyPlanner />);

    expect(await screen.findByText("No recipe meets all of your limits")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Busy weekday, high protein" })).toHaveAttribute("aria-pressed", "true");
    expect(calls.find((call) => call.path === "/api/plans/weekly")?.body).toMatchObject({
      constraints: { maxDurationMinutes: 30 },
      targets: { protein: 40 },
    });
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText("Garlic Chicken Stir Fry")).toBeInTheDocument();
    expect(screen.getByText("chicken breast")).toBeInTheDocument();
    await waitFor(() => {
      const planCalls = calls.filter((call) => call.path === "/api/plans/weekly");
      expect(planCalls.at(-1)?.body).toMatchObject({ constraints: { maxDurationMinutes: 45 } });
    });
  });

  it("asks a guest to switch role instead of saving", async () => {
    stubPlanner();
    const user = userEvent.setup();
    renderWithProviders(<WeeklyPlanner />);

    await user.click(await screen.findByRole("button", { name: "Save plan" }));
    expect(screen.getByRole("region", { name: "Save your plan? Pick a name" })).toBeInTheDocument();
    expect(window.localStorage.getItem(USER_DATA_KEY)).toBeNull();
  });

  it("saves the plan for the User role with meal 1 on Monday", async () => {
    window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
    stubPlanner();
    const user = userEvent.setup();
    renderWithProviders(<WeeklyPlanner />);

    await user.click(await screen.findByRole("button", { name: "Save plan" }));
    const dialog = await screen.findByRole("dialog");
    await user.clear(within(dialog).getByLabelText("Plan name"));
    await user.type(within(dialog).getByLabelText("Plan name"), "Busy week");
    await user.click(within(dialog).getByRole("button", { name: "Save plan" }));

    await waitFor(() => expect(window.localStorage.getItem(USER_DATA_KEY)).not.toBeNull());
    const stored = JSON.parse(window.localStorage.getItem(USER_DATA_KEY) ?? "{}");
    expect(stored.plans[0].name).toBe("Busy week");
    expect(stored.plans[0].items[0]).toMatchObject({ day: 0, recipeId: weeklyPlanFixture.meals[0].recipe.id });
    expect(await screen.findByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });
});
