import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RelaxationPanel, relaxationTitle } from "@/components/recipes/relaxation-panel";
import { noLimits, relaxationFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

describe("relaxationTitle", () => {
  it("says why the list is short", () => {
    expect(relaxationTitle(0, 0, 5)).toBe("No recipe meets all of your limits");
    expect(relaxationTitle(1, 1, 5)).toBe("Only 1 recipe meets all of your limits (you asked for 5)");
    expect(relaxationTitle(3, 3, 5)).toBe("Only 3 recipes meet all of your limits (you asked for 5)");
    expect(relaxationTitle(12, 4, 5)).toBe("Only 4 of the 5 you asked for could be filled");
  });
});

describe("RelaxationPanel", () => {
  it("applies the constraints of the chosen relaxation", async () => {
    const onApply = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <RelaxationPanel
        found={0}
        returned={0}
        wanted={5}
        relaxations={[relaxationFixture]}
        current={{ ...noLimits, maxDurationMinutes: 15 }}
        onApply={onApply}
      />,
    );
    expect(screen.getByText("No recipe meets all of your limits")).toBeInTheDocument();
    expect(screen.getByText("Raise the time limit to 45 min (was 15 min)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalledWith(relaxationFixture.constraints);
  });

  it("shows nothing when there is no relaxation", () => {
    const { container } = renderWithProviders(
      <RelaxationPanel found={0} returned={0} wanted={5} relaxations={[]} current={noLimits} onApply={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
