"use client";

import Link from "next/link";

import { StatTile } from "@/components/feedback/stat-tile";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ADMIN_COPY } from "@/content/admin";
import { fillTemplate } from "@/content/copy";
import type { AdminOverview, TableGroup } from "@/lib/admin/schemas";
import { TABLE_GROUPS } from "@/lib/admin/schemas";
import { useAdminOverview } from "@/lib/admin/queries";
import { formatDateTime, formatInteger } from "@/lib/format";

import { AdminSection, QueryView } from "./admin-parts";
import { recipeHref } from "@/lib/recipe-links";

const copy = ADMIN_COPY.overview;

function rowsInGroup(overview: AdminOverview, group: TableGroup): number {
  return overview.tables.filter((table) => table.group === group).reduce((sum, table) => sum + table.rows, 0);
}

function GroupTiles({ overview }: { overview: AdminOverview }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {TABLE_GROUPS.map((group) => (
        <StatTile key={group} label={copy.groups[group]} value={formatInteger(rowsInGroup(overview, group))} />
      ))}
    </div>
  );
}

function TableSizes({ overview }: { overview: AdminOverview }) {
  return (
    <Table>
      <TableCaption className="sr-only">{copy.tablesTitle}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{copy.columns.table}</TableHead>
          <TableHead>{copy.columns.group}</TableHead>
          <TableHead className="text-right">{copy.columns.rows}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {overview.tables.map((table) => (
          <TableRow key={table.name}>
            <TableCell className="font-mono">{table.name}</TableCell>
            <TableCell>{copy.groups[table.group]}</TableCell>
            <TableCell className="text-right tabular-nums">{formatInteger(table.rows)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ImportRun({ overview }: { overview: AdminOverview }) {
  const run = overview.importRun;
  if (!run) {
    return <p className="text-body text-muted-foreground">{copy.importNone}</p>;
  }
  return (
    <p className="text-body">
      {fillTemplate(copy.importSummary, {
        imported: formatInteger(run.rowsImported),
        read: formatInteger(run.rowsRead),
        rejected: formatInteger(run.rowsRejected),
        date: formatDateTime(run.finishedAt),
      })}
    </p>
  );
}

function EventCounts({ overview }: { overview: AdminOverview }) {
  if (overview.eventCounts.length === 0) {
    return <p className="text-body text-muted-foreground">{copy.eventsEmpty}</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {overview.eventCounts.map((event) => (
        <StatTile
          key={event.eventType}
          label={ADMIN_COPY.eventTypes[event.eventType] ?? event.eventType}
          value={formatInteger(event.count)}
        />
      ))}
    </div>
  );
}

function MostOpened({ overview }: { overview: AdminOverview }) {
  if (overview.mostOpenedRecipes.length === 0) {
    return <p className="text-body text-muted-foreground">{copy.topEmpty}</p>;
  }
  return (
    <Table>
      <TableCaption className="sr-only">{copy.topTitle}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{copy.topColumns.recipe}</TableHead>
          <TableHead className="text-right">{copy.topColumns.opens}</TableHead>
          <TableHead className="text-right">{copy.topColumns.users}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {overview.mostOpenedRecipes.map((recipe) => (
          <TableRow key={recipe.recipeId}>
            <TableCell>
              <Link href={recipeHref(recipe.recipeId)} className="underline-offset-4 hover:underline">
                {recipe.recipeName}
              </Link>
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatInteger(recipe.opens)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatInteger(recipe.users)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function OverviewPanel() {
  return (
    <QueryView query={useAdminOverview()}>
      {(overview) => (
        <div className="flex flex-col gap-8">
          <AdminSection title={copy.tablesTitle} intro={copy.tablesIntro}>
            <GroupTiles overview={overview} />
            <TableSizes overview={overview} />
          </AdminSection>
          <AdminSection title={copy.importTitle}>
            <ImportRun overview={overview} />
          </AdminSection>
          <AdminSection title={copy.eventsTitle}>
            <EventCounts overview={overview} />
          </AdminSection>
          <AdminSection title={copy.topTitle} intro={copy.topIntro}>
            <MostOpened overview={overview} />
          </AdminSection>
        </div>
      )}
    </QueryView>
  );
}
