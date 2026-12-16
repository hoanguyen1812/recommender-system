import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { GroupPlanner } from "@/features/group/group-planner";
import type { GroupPlanRequest } from "@/lib/api/requests";
import { catalogResponse, stubApi } from "@/test/api-stub";
import { groupPlanFixture, jsonResponse, shortGroupPlanFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

describe("GroupPlanner", () => {
  it("hides the menu while two people share a name", async () => {
    stubApi((call) => catalogResponse(call) ?? jsonResponse(groupPlanFixture));
    const user = userEvent.setup();
    renderWithProviders(<GroupPlanner />);
    expect(await screen.findByText("Garlic Chicken Stir Fry")).toBeInTheDocument();

    const [, secondName] = screen.getAllByRole("textbox", { name: "Name" });
    await user.clear(secondName);
    await user.type(secondName, "alex");

    expect(screen.getByText("Names must be different.")).toBeInTheDocument();
    expect(screen.queryByText("Garlic Chicken Stir Fry")).not.toBeInTheDocument();
  });

  it("applies a relaxation that removes the time limit", async () => {
    const calls = stubApi((call) => {
      const catalog = catalogResponse(call);
      if (catalog) {
        return catalog;
      }
      const request = call.body as GroupPlanRequest;
      const hasNoTimeLimit = request.constraints?.maxDurationMinutes === null;
      return jsonResponse(hasNoTimeLimit ? groupPlanFixture : shortGroupPlanFixture);
    });
    const user = userEvent.setup();
    renderWithProviders(<GroupPlanner />);

    expect(await screen.findByText("Remove the time limit")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText("Garlic Chicken Stir Fry")).toBeInTheDocument();
    await waitFor(() => {
      const planCalls = calls.filter((call) => call.path === "/api/plans/group");
      expect(planCalls.at(-1)?.body).toMatchObject({ constraints: { maxDurationMinutes: null } });
    });
  });
});
