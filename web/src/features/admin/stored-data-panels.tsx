"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ADMIN_COPY } from "@/content/admin";
import { fillTemplate } from "@/content/copy";
import { ROLE_NAMES } from "@/content/roles";
import { type FridgeSettings, fridgeSettingsSchema } from "@/features/fridge/fridge-settings";
import { useAdminPreferences, useAdminSavedData } from "@/lib/admin/queries";
import type { AdminPreference, UserSavedData } from "@/lib/admin/schemas";
import { formatDateTime, formatInteger } from "@/lib/format";
import type { SavingRole } from "@/lib/user-data/schemas";

import { QueryView } from "./admin-parts";

const preferenceCopy = ADMIN_COPY.preferences;
const savedCopy = ADMIN_COPY.savedData;

function listOrNone(values: readonly string[]): string {
  return values.length > 0 ? values.join(", ") : preferenceCopy.none;
}

function valueOrNone(value: string | number | null): string {
  return value === null ? preferenceCopy.none : String(value);
}

function fridgeFields(settings: FridgeSettings): [string, string][] {
  const fields = preferenceCopy.fields;
  const durationLimit =
    settings.maxDurationMinutes === null
      ? preferenceCopy.none
      : fillTemplate(preferenceCopy.minutes, { minutes: formatInteger(settings.maxDurationMinutes) });
  return [
    [fields.ingredients, listOrNone(settings.ingredients)],
    [fields.staples, settings.useStaples ? listOrNone(settings.staples) : preferenceCopy.staplesOff],
    [fields.exclude, listOrNone(settings.exclude)],
    [fields.diet, valueOrNone(settings.diet)],
    [fields.maxDurationMinutes, durationLimit],
    [fields.categories, listOrNone(settings.categories)],
    [fields.maxMissing, valueOrNone(settings.maxMissing)],
    [fields.sort, settings.sort],
  ];
}

function PreferenceCard({ preference }: { preference: AdminPreference }) {
  const parsed = fridgeSettingsSchema.safeParse(preference.value);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{ROLE_NAMES[preference.userId as SavingRole] ?? preference.userId}</CardTitle>
        <p className="text-helper text-muted-foreground">
          {fillTemplate(preferenceCopy.updated, { date: formatDateTime(preference.updatedAt) })}
        </p>
      </CardHeader>
      <CardContent>
        {parsed.success ? (
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
            {fridgeFields(parsed.data).map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-helper text-muted-foreground">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <pre className="text-helper break-words whitespace-pre-wrap">{JSON.stringify(preference.value, null, 2)}</pre>
        )}
      </CardContent>
    </Card>
  );
}

export function PreferencePanel() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-muted-foreground">{preferenceCopy.intro}</p>
      <QueryView query={useAdminPreferences()}>
        {(preferences) =>
          preferences.length === 0 ? (
            <p className="text-body text-muted-foreground">{preferenceCopy.empty}</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {preferences.map((preference) => (
                <PreferenceCard key={`${preference.userId}-${preference.preferenceKey}`} preference={preference} />
              ))}
            </div>
          )
        }
      </QueryView>
    </div>
  );
}

function SearchLines({ data }: { data: UserSavedData }) {
  if (data.searches.length === 0) {
    return <p className="text-body text-muted-foreground">{savedCopy.noSearches}</p>;
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {data.searches.map((search) => (
        <li key={search.id} className="break-words">
          {fillTemplate(savedCopy.searchLine, {
            ingredients: search.ingredients.join(", "),
            results: formatInteger(search.resultCount),
            opened: formatInteger(search.opened.length),
          })}
        </li>
      ))}
    </ul>
  );
}

function PlanLines({ data }: { data: UserSavedData }) {
  if (data.plans.length === 0) {
    return <p className="text-body text-muted-foreground">{savedCopy.noPlans}</p>;
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {data.plans.map((plan) => (
        <li key={plan.id} className="break-words">
          {fillTemplate(savedCopy.planLine, {
            name: plan.name,
            week: plan.weekStart,
            meals: formatInteger(plan.items.length),
          })}
        </li>
      ))}
    </ul>
  );
}

function RatingLines({ data }: { data: UserSavedData }) {
  if (data.ratings.length === 0) {
    return <p className="text-body text-muted-foreground">{savedCopy.noRatings}</p>;
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {data.ratings.map((rating) => (
        <li key={rating.recipeId} className="break-words">
          {fillTemplate(savedCopy.ratingLine, { name: rating.recipeName, stars: formatInteger(rating.stars) })}
        </li>
      ))}
    </ul>
  );
}

function SavedDataCard({ data }: { data: UserSavedData }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{ROLE_NAMES[data.userId]}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">
            {fillTemplate(savedCopy.searches, { count: formatInteger(data.searches.length) })}
          </h3>
          <SearchLines data={data} />
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">{fillTemplate(savedCopy.plans, { count: formatInteger(data.plans.length) })}</h3>
          <PlanLines data={data} />
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">
            {fillTemplate(savedCopy.ratings, { count: formatInteger(data.ratings.length) })}
          </h3>
          <RatingLines data={data} />
        </div>
      </CardContent>
    </Card>
  );
}

export function SavedDataPanel() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-muted-foreground">{savedCopy.intro}</p>
      <QueryView query={useAdminSavedData()}>
        {(users) => (
          <div className="grid gap-4 lg:grid-cols-2">
            {users.map((data) => (
              <SavedDataCard key={data.userId} data={data} />
            ))}
          </div>
        )}
      </QueryView>
    </div>
  );
}
