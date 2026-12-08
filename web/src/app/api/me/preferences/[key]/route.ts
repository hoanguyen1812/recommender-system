import type { NextRequest } from "next/server";

import { userDataRoute } from "@/lib/server/user-data/http";
import { preferenceSchemaFor } from "@/lib/server/user-data/params";
import { validated } from "@/lib/user-data/store-rules";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/me/preferences/[key]">) {
  const { key } = await ctx.params;
  return userDataRoute(request, async ({ store, role }) => {
    preferenceSchemaFor(key);
    return { value: await store.getPreference(role, key) };
  });
}

export async function PUT(request: NextRequest, ctx: RouteContext<"/api/me/preferences/[key]">) {
  const { key } = await ctx.params;
  return userDataRoute(request, ({ store, role, body }) =>
    store.savePreference(role, key, validated(preferenceSchemaFor(key), body)),
  );
}
