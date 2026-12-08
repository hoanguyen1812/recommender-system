import {
  BookOpenText,
  Bookmark,
  CalendarDays,
  CookingPot,
  DatabaseZap,
  GitCompareArrows,
  House,
  type LucideIcon,
  Refrigerator,
  UsersRound,
} from "lucide-react";

import { NAV_GROUPS, PAGES } from "@/content/copy";
import type { Role } from "@/lib/user-data/schemas";

export interface NavigationItem {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

export interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

function item(href: string, page: (typeof PAGES)[keyof typeof PAGES], icon: LucideIcon): NavigationItem {
  return { href, label: page.navLabel, description: page.hint, icon };
}

export const NAVIGATION: NavigationGroup[] = [
  {
    label: NAV_GROUPS.start,
    items: [
      item("/", PAGES.home, House),
      item("/pantry", PAGES.pantry, Refrigerator),
      item("/recipes", PAGES.recipes, BookOpenText),
      item("/kitchen", PAGES.kitchen, Bookmark),
    ],
  },
  {
    label: NAV_GROUPS.suggestions,
    items: [item("/planner", PAGES.planner, CalendarDays), item("/group", PAGES.group, UsersRound)],
  },
  {
    label: NAV_GROUPS.understand,
    items: [item("/compare", PAGES.compare, GitCompareArrows), item("/about", PAGES.about, CookingPot)],
  },
];

export const NAVIGATION_ITEMS: NavigationItem[] = NAVIGATION.flatMap((group) => group.items);

export const ADMIN_NAVIGATION: NavigationGroup = {
  label: NAV_GROUPS.admin,
  items: [item("/admin", PAGES.admin, DatabaseZap)],
};

export function navigationFor(role: Role): NavigationGroup[] {
  return role === "admin" ? [...NAVIGATION, ADMIN_NAVIGATION] : NAVIGATION;
}

export function navigationItemsFor(role: Role): NavigationItem[] {
  return navigationFor(role).flatMap((group) => group.items);
}

export function isActive(href: string, pathname: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
