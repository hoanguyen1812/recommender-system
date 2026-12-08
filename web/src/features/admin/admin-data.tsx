"use client";

import { ShieldCheck } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ADMIN_COPY } from "@/content/admin";
import { switchRole } from "@/features/roles/role-switcher";
import { useRole } from "@/lib/user-data/role-store";

import { InteractionLog } from "./interaction-log";
import { KnowledgeBasePanel } from "./knowledge-base-panel";
import { OverviewPanel } from "./overview-panel";
import { RecipeFeaturesPanel } from "./recipe-features-panel";
import { PreferencePanel, SavedDataPanel } from "./stored-data-panels";

const TABS = [
  { value: "overview", label: ADMIN_COPY.tabs.overview, Panel: OverviewPanel },
  { value: "interactions", label: ADMIN_COPY.tabs.interactions, Panel: InteractionLog },
  { value: "preferences", label: ADMIN_COPY.tabs.preferences, Panel: PreferencePanel },
  { value: "saved-data", label: ADMIN_COPY.tabs.savedData, Panel: SavedDataPanel },
  { value: "recipes", label: ADMIN_COPY.tabs.recipes, Panel: RecipeFeaturesPanel },
  { value: "knowledge", label: ADMIN_COPY.tabs.knowledge, Panel: KnowledgeBasePanel },
] as const;

function NotAdmin() {
  const copy = ADMIN_COPY.notAdmin;
  return (
    <EmptyState
      icon={ShieldCheck}
      title={copy.title}
      action={<Button onClick={() => switchRole("admin")}>{copy.action}</Button>}
    >
      {copy.body}
    </EmptyState>
  );
}

export function AdminData() {
  if (useRole() !== "admin") {
    return <NotAdmin />;
  }
  return (
    <div className="flex flex-col gap-6">
      <p className="text-helper text-muted-foreground">{ADMIN_COPY.demoNote}</p>
      <Tabs defaultValue="overview" className="gap-6">
        <TabsList className="w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto sm:w-fit">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="h-auto min-h-10 flex-none whitespace-normal">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map(({ value, Panel }) => (
          <TabsContent key={value} value={value}>
            <Panel />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
