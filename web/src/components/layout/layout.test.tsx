import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CommandMenu } from "@/components/layout/command-menu";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { isActive } from "@/lib/navigation";
import { matchesSearch } from "@/lib/search";
import { ROLE_STORAGE_KEY } from "@/lib/user-data/role-store";
import { jsonResponse, recipePageFixture, recipeSummaryFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

const navigation = vi.hoisted(() => ({ pathname: "/", push: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push }),
}));

beforeEach(() => {
  navigation.pathname = "/";
  navigation.push.mockReset();
});

describe("isActive", () => {
  it("matches the overview only on the root path", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/", "/recipes")).toBe(false);
  });

  it("matches nested routes but not shared prefixes", () => {
    expect(isActive("/recipes", "/recipes/view")).toBe(true);
    expect(isActive("/planner", "/plannerx")).toBe(false);
  });
});

describe("SidebarNav", () => {
  it("marks the current page", () => {
    navigation.pathname = "/recipes/view";
    renderWithProviders(<SidebarNav />);
    expect(screen.getByRole("link", { name: "Browse recipes" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("shows the Stored data page only to the Admin role", () => {
    window.localStorage.setItem(ROLE_STORAGE_KEY, "user");
    const { unmount } = renderWithProviders(<SidebarNav />);
    expect(screen.queryByRole("link", { name: "Stored data" })).not.toBeInTheDocument();
    unmount();

    window.localStorage.setItem(ROLE_STORAGE_KEY, "admin");
    renderWithProviders(<SidebarNav />);
    expect(screen.getByRole("link", { name: "Stored data" })).toHaveAttribute("href", "/admin");
    window.localStorage.clear();
  });
});

describe("CommandMenu", () => {
  it("opens with Ctrl+K and navigates to a page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ ...recipePageFixture, items: [], total: 0 })),
    );
    const user = userEvent.setup();
    renderWithProviders(<CommandMenu />);
    await user.keyboard("{Control>}k{/Control}");
    const input = await screen.findByPlaceholderText("Type a page or recipe name…");
    await user.type(input, "fridge");
    await user.click(await screen.findByRole("option", { name: /Cook from your fridge/ }));
    expect(navigation.push).toHaveBeenCalledWith("/pantry");
  });

  it("searches recipes through the BFF and opens the chosen one", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(recipePageFixture));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderWithProviders(<CommandMenu />);
    await user.click(screen.getByRole("button", { name: /Search recipes and pages/ }));
    await user.type(await screen.findByPlaceholderText("Type a page or recipe name…"), "garlic");
    await user.click(await screen.findByRole("option", { name: /Garlic Chicken Stir Fry/ }));
    expect(navigation.push).toHaveBeenCalledWith("/recipes/view?id=42");
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/recipes?search=garlic&pageSize=8",
        expect.objectContaining({ method: "GET" }),
      ),
    );
  });

  it("keeps the server's recipe order instead of re-sorting it", async () => {
    const lasagnas = [
      { ...recipeSummaryFixture, id: 1, name: "Lasagna" },
      { ...recipeSummaryFixture, id: 2, name: "Easy Lasagna Soup" },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ ...recipePageFixture, items: lasagnas, total: 2 })),
    );
    const user = userEvent.setup();
    renderWithProviders(<CommandMenu />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(await screen.findByPlaceholderText("Type a page or recipe name…"), "lasagna");
    await screen.findByRole("option", { name: /Easy Lasagna Soup/ });
    const names = screen.getAllByRole("option").map((option) => option.textContent);
    expect(names).toEqual(["Lasagna", "Easy Lasagna Soup"]);
  });

  it("says so when recipe search fails instead of showing no matches", async () => {
    const body = { error: { code: "backend_unavailable", message: "down" } };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(body, { status: 503 })),
    );
    const user = userEvent.setup();
    renderWithProviders(<CommandMenu />);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(await screen.findByPlaceholderText("Type a page or recipe name…"), "garlic");
    expect(await screen.findByText("Recipe search isn't available right now.")).toBeInTheDocument();
    expect(screen.queryByText("No matches.")).not.toBeInTheDocument();
  });
});

describe("matchesSearch", () => {
  it("needs every typed word somewhere in the text, ignoring case", () => {
    expect(matchesSearch("Weekly planner Meals that meet every limit", "PLAN meals")).toBe(true);
    expect(matchesSearch("Weekly planner", "plan soup")).toBe(false);
    expect(matchesSearch("Anything", "   ")).toBe(true);
  });
});
