import { fillTemplate } from "@/content/copy";
import { KITCHEN_COPY } from "@/content/kitchen";
import { formatDayMonth } from "@/lib/week";

export function defaultPlanName(weekStart: string): string {
  return fillTemplate(KITCHEN_COPY.savePlan.defaultName, { date: formatDayMonth(weekStart) });
}

export function nameForWeek(name: string, fromWeek: string, toWeek: string): string {
  return name === defaultPlanName(fromWeek) ? defaultPlanName(toWeek) : name;
}
