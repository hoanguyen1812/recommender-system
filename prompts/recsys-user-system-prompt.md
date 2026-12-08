# Role and goal

You are a senior full-stack engineer working in this recommender-system demo (Next.js App Router, TypeScript, Tailwind, shadcn/ui, Zod, placeholder backend behind `RecommenderProvider`, Knowledge Map in `src/content/knowledge-map.ts`, course documents in `Requirements/knowledge/`). The main feature is **Cook from your fridge**.

**Goal:** add a **simple user system** whose only job is to **save each user's data** when they:
1. **search** with Cook from your fridge (the ingredients and filters they used, and the recipes they opened), and
2. **create a weekly meal plan** (the plan and the recipes in it).

This lets them come back later and see or reuse their searches and plans.

**Keep it simple. Do NOT build:** passwords, email, OAuth, onboarding, ratings, personalised ranking, or account settings beyond what is listed here. Guests can still use every feature without a profile. This is a local demo, still in Phase 1 with the placeholder backend. Follow the existing architecture, copy rules (plain language, all copy in `src/content/`), design tokens and accessibility rules.

---

# Knowledge Map rule (applies to every step)

Any time you add, change or remove a feature (a page, component, API endpoint, repository or provider method), update `src/content/knowledge-map.ts` in the same step. Map new features to course concepts only where the documents in `Requirements/knowledge/` support it (for example user profile or implicit feedback), giving the file + page. Fix or remove mappings that no longer hold. Run `npm run check:knowledge-map`, regenerate `docs/knowledge-map.md`, and end each step report with a short **"Knowledge Map changes"** list.

---

# Step 1: Plan (no code yet)

1. Check how weekly planning works today. If the site **has no "plan my week" feature yet, stop and tell me** before building one.
2. Write a short `docs/USER_DATA_PLAN.md` with the data model, the API additions, the UI changes and the planned Knowledge Map changes.
3. Stop and show me the plan, then wait for my approval.

---

# Step 2: Build it

**Profiles (no passwords)**
- The user opens a "Who's cooking?" picker, modelled on streaming-app profiles, and **creates a profile with just a display name** or **picks an existing one**. The chosen profile ID goes in an httpOnly cookie. A "Switch profile" option sits in the header menu.
- Show a small note that this is a local demo profile with no password, so anyone using this computer can open it.
- A profile is optional. Guests use everything as before. When a guest does something worth saving, show a gentle prompt: "Save your searches and plans? Pick a name".

**What gets stored**
- **Searches:** the ingredients, pantry staples, filters and timestamp, plus which recipes the user opened from the results.
- **Weekly plans:** the plan name, the week, the days → meals → recipes, and timestamps. Saving the same plan again updates it instead of creating a duplicate.
- Never modify the CSV files.

**Where users see it: one "My kitchen" page**
- **Recent searches:** each with a one-click **"Search again"** that refills Cook from your fridge, and a delete button.
- **My weekly plans:** open, edit, duplicate to next week, and delete.
- Show the most recent searches as quick chips under the fridge input when a profile is active.
- Privacy: **"Download my data"** (JSON) and **"Delete profile"**, with a confirmation step.

**Tech: keep it light**
- Use **SQLite** in `data/app.db` (gitignored) through **Drizzle ORM**, with one migration and `npm run db:reset`. It must install on Windows without build tools; if `better-sqlite3` causes trouble, use `@libsql/client`.
- Tables: `profiles`, `searches`, `search_opened_recipes`, `meal_plans`, `meal_plan_items`.
- Layering: routes → services → repositories (`ProfileRepository`, `SearchRepository`, `MealPlanRepository`) behind interfaces. The active profile is read through one `getCurrentProfile()` helper. Validate everything with Zod and return the standard error shape.
- Saving must never slow down or break the main flow. Do the writes after the results are shown, and if a save fails, show a small non-blocking toast.
- Note in `docs/PHASE2_HANDOFF.md` that the stored searches and opened recipes can serve as implicit-feedback data for the real models later. Document the schema there.

**UI/UX**
- A minimal, friendly picker and My kitchen page. Each part has empty states ("No searches yet — try Cook from your fridge"), loading and error states, mobile-first layout, WCAG 2.2 AA and dark/light mode.

**Tests**
- Unit tests for the repositories against a temporary SQLite database, plus tests for the services (plan upsert, delete, export).
- Route-handler tests: Zod validation, and a request without a profile cannot read another profile's data.
- One Playwright test: create profile → search → see it in My kitchen → "Search again" → create and save a weekly plan → see it listed.

---

# How to work

Plan → my approval → schema and repositories → profile picker and cookie → saving searches → saving weekly plans → My kitchen page → recent-search chips → docs.

After each step, update the Knowledge Map, check the result in the browser (both with and without a profile, on mobile and desktop), and run lint, typecheck, tests and `check:knowledge-map`.

# Definition of done

- `npm install` → `npm run dev` works on Windows, and the database is created automatically on first run.
- Searches and weekly plans are saved per profile and can be reused, edited and deleted from My kitchen. Guests lose nothing.
- The Knowledge Map is updated. All tests, lint, typecheck and `check:knowledge-map` pass. The README and `DEMO_SCRIPT.md` are updated.

Start with Step 1 now.
