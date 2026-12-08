import type { PickedRecipe } from "@/components/forms/recipe-picker";
import type { GroupAggregation, GroupPlanRequest } from "@/lib/api/requests";
import { GROUP_COPY, PRESET_COPY } from "@/content/forms";

export const MAX_MEMBERS = 8;

export interface MemberDraft {
  id: number;
  name: string;
  excludedIngredients: string[];
  likedIngredient: string | null;
  likedRecipe: PickedRecipe | null;
}

export interface GroupSettings {
  members: MemberDraft[];
  groupSize: number;
  dishes: number;
  aggregation: GroupAggregation;
  maxDurationMinutes: number | null;
  categories: string[] | null;
}

export interface GroupPreset {
  label: string;
  settings: GroupSettings;
}

export function newMember(id: number, name: string): MemberDraft {
  return { id, name, excludedIngredients: [], likedIngredient: null, likedRecipe: null };
}

export const DEFAULT_GROUP_SETTINGS: GroupSettings = {
  members: [newMember(1, "Alex"), newMember(2, "Sam")],
  groupSize: 4,
  dishes: 3,
  aggregation: "least_misery",
  maxDurationMinutes: null,
  categories: null,
};

export const GROUP_PRESETS: GroupPreset[] = [
  {
    label: PRESET_COPY.names.weekendForFour,
    settings: {
      ...DEFAULT_GROUP_SETTINGS,
      members: [
        { ...newMember(1, "Alex"), excludedIngredients: ["nut", "peanut", "almond", "walnut", "pecan", "cashew"] },
        { ...newMember(2, "Sam"), excludedIngredients: ["milk", "cheese", "butter", "cream", "yogurt"] },
        { ...newMember(3, "Kim"), likedIngredient: "chicken" },
        { ...newMember(4, "Lee"), likedRecipe: { id: 135599, name: "Lasagna" } },
      ],
      maxDurationMinutes: 120,
    },
  },
];

export const INITIAL_GROUP_SETTINGS: GroupSettings = GROUP_PRESETS[0].settings;

export function hasFavourites(members: MemberDraft[]): boolean {
  return members.some((member) => member.likedIngredient !== null || member.likedRecipe !== null);
}

export function nextMemberId(members: MemberDraft[]): number {
  return Math.max(0, ...members.map((member) => member.id)) + 1;
}

export function memberIssues(members: MemberDraft[]): string[] {
  const names = members.map((member) => member.name.trim().toLowerCase());
  const issues: string[] = [];
  if (names.some((name) => name.length === 0)) {
    issues.push(GROUP_COPY.errors.missingName);
  }
  const filledNames = names.filter((name) => name.length > 0);
  if (new Set(filledNames).size !== filledNames.length) {
    issues.push(GROUP_COPY.errors.duplicateName);
  }
  return issues;
}

export function groupRequestFrom(settings: GroupSettings): GroupPlanRequest | null {
  if (memberIssues(settings.members).length > 0) {
    return null;
  }
  return {
    members: settings.members.map((member) => ({
      name: member.name.trim(),
      excludedIngredients: member.excludedIngredients,
      likedIngredient: member.likedIngredient,
      likedRecipeId: member.likedRecipe?.id ?? null,
    })),
    groupSize: Math.max(settings.groupSize, settings.members.length),
    dishes: settings.dishes,
    aggregation: settings.aggregation,
    constraints: { maxDurationMinutes: settings.maxDurationMinutes, categories: settings.categories },
  };
}
