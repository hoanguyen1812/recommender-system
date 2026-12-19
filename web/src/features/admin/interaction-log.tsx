"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_COPY } from "@/content/admin";
import { ROLE_NAMES } from "@/content/roles";
import { type InteractionFilters, useAdminInteractions } from "@/lib/admin/queries";
import { ADMIN_PAGE_SIZE, type AdminInteraction } from "@/lib/admin/schemas";
import { formatDateTime } from "@/lib/format";
import { SAVING_ROLES, type SavingRole } from "@/lib/user-data/schemas";

import { Pager, QueryView } from "./admin-parts";
import { recipeHref } from "@/lib/recipe-links";

const copy = ADMIN_COPY.interactions;
const ANY = "any";
const EVENT_TYPES = Object.keys(ADMIN_COPY.eventTypes);

const SHOWN_IN_RECIPE_COLUMN = "recipeName";

function isEmptyValue(value: unknown): boolean {
  const isEmptyList = Array.isArray(value) && value.length === 0;
  return value === null || value === undefined || isEmptyList;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function detailLines(details: Record<string, unknown>): string[] {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(details)) {
    if (key === SHOWN_IN_RECIPE_COLUMN || isEmptyValue(value)) {
      continue;
    }
    if (isPlainObject(value)) {
      lines.push(...detailLines(value));
    } else if (Array.isArray(value)) {
      lines.push(`${key}: ${value.join(", ")}`);
    } else {
      lines.push(`${key}: ${String(value)}`);
    }
  }
  return lines;
}

export function describeDetails(details: Record<string, unknown>): string {
  return detailLines(details).join(" · ");
}

function recipeNameOf(event: AdminInteraction): string | null {
  const name = event.details.recipeName;
  return typeof name === "string" ? name : null;
}

function RoleFilter({ value, onChange }: { value: SavingRole | null; onChange: (role: SavingRole | null) => void }) {
  const selectId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={selectId}>{copy.userLabel}</Label>
      <Select value={value ?? ANY} onValueChange={(next) => onChange(next === ANY ? null : (next as SavingRole))}>
        <SelectTrigger id={selectId} className="w-full sm:w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{copy.anyUser}</SelectItem>
          {SAVING_ROLES.map((role) => (
            <SelectItem key={role} value={role}>
              {ROLE_NAMES[role]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function TypeFilter({ value, onChange }: { value: string | null; onChange: (type: string | null) => void }) {
  const selectId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={selectId}>{copy.typeLabel}</Label>
      <Select value={value ?? ANY} onValueChange={(next) => onChange(next === ANY ? null : next)}>
        <SelectTrigger id={selectId} className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{copy.anyType}</SelectItem>
          {EVENT_TYPES.map((type) => (
            <SelectItem key={type} value={type}>
              {ADMIN_COPY.eventTypes[type]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function RecipeCell({ event }: { event: AdminInteraction }) {
  const name = recipeNameOf(event);
  if (event.recipeId === null) {
    return null;
  }
  return (
    <Link href={recipeHref(event.recipeId)} className="underline-offset-4 hover:underline">
      {name ?? event.recipeId}
    </Link>
  );
}

function EventTable({ events }: { events: AdminInteraction[] }) {
  return (
    <Table>
      <TableCaption className="sr-only">{ADMIN_COPY.tabs.interactions}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{copy.columns.time}</TableHead>
          <TableHead>{copy.columns.user}</TableHead>
          <TableHead>{copy.columns.type}</TableHead>
          <TableHead>{copy.columns.item}</TableHead>
          <TableHead>{copy.columns.details}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id}>
            <TableCell className="whitespace-nowrap tabular-nums">{formatDateTime(event.occurredAt)}</TableCell>
            <TableCell>{ROLE_NAMES[event.userId as SavingRole] ?? event.userId}</TableCell>
            <TableCell className="whitespace-nowrap">
              {ADMIN_COPY.eventTypes[event.eventType] ?? event.eventType}
            </TableCell>
            <TableCell className="min-w-40">
              <RecipeCell event={event} />
            </TableCell>
            <TableCell className="min-w-64 text-helper whitespace-normal break-words text-muted-foreground">
              {describeDetails(event.details)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function InteractionLog() {
  const [filters, setFilters] = useState<InteractionFilters>({ user: null, type: null, offset: 0 });
  const query = useAdminInteractions(filters);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-muted-foreground">{copy.intro}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <RoleFilter value={filters.user} onChange={(user) => setFilters({ ...filters, user, offset: 0 })} />
        <TypeFilter value={filters.type} onChange={(type) => setFilters({ ...filters, type, offset: 0 })} />
      </div>
      <QueryView query={query}>
        {(page) =>
          page.total === 0 ? (
            <p className="text-body text-muted-foreground">{copy.empty}</p>
          ) : (
            <>
              <EventTable events={page.events} />
              <Pager
                offset={filters.offset}
                pageSize={ADMIN_PAGE_SIZE}
                total={page.total}
                onChange={(offset) => setFilters({ ...filters, offset })}
              />
            </>
          )
        }
      </QueryView>
    </div>
  );
}
