import type { Role } from "@/lib/user-data/schemas";

export const ROLE_NAMES: Record<Role, string> = {
  admin: "Admin",
  user: "User",
  guest: "Guest",
};

export const ROLE_COPY = {
  label: "Role",
  triggerLabel: "Role: {role}. Change role",
  hints: {
    admin: "Saves its own searches and plans",
    user: "Saves its own searches and plans",
    guest: "Nothing is saved",
  } satisfies Record<Role, string>,
  note: "Demo roles with no password. Anyone using this app can switch between them.",
  switched: "You're now cooking as {role}.",
  prompt: {
    title: "Save your searches and plans?",
    body: "Switch to the User role. No password needed, and your searches and plans are saved in the app's database.",
    action: "Switch to User",
    dismiss: "Not now",
  },
} as const;

export const USER_DATA_ERRORS = {
  not_found: "That item no longer exists. It may have been deleted in another tab.",
  plan_exists: "You already have a plan with that name for that week. Pick another name or week.",
  validation_error: "Some of the details aren't valid, so nothing was saved.",
  storage_unavailable: "The app couldn't reach its database, so nothing was saved. Try again in a moment.",
} as const;
