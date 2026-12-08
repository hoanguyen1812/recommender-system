"use client";

import { UserRound } from "lucide-react";

import { showToast } from "@/components/feedback/toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fillTemplate } from "@/content/copy";
import { ROLE_COPY, ROLE_NAMES } from "@/content/roles";
import { setRole, useRole } from "@/lib/user-data/role-store";
import { ROLES, type Role, roleSchema } from "@/lib/user-data/schemas";

export function switchRole(role: Role): void {
  setRole(role);
  showToast(fillTemplate(ROLE_COPY.switched, { role: ROLE_NAMES[role] }));
}

export function RoleSwitcher() {
  const role = useRole();

  function handleChange(value: string) {
    const parsed = roleSchema.safeParse(value);
    if (parsed.success && parsed.data !== role) {
      switchRole(parsed.data);
    }
  }

  return (
    <Select value={role} onValueChange={handleChange}>
      <SelectTrigger
        size="sm"
        aria-label={fillTemplate(ROLE_COPY.triggerLabel, { role: ROLE_NAMES[role] })}
        className="gap-1.5 max-sm:px-2.5 max-sm:*:data-[slot=select-value]:hidden!"
      >
        <UserRound aria-hidden />
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="max-w-64">
        {ROLES.map((option) => (
          <SelectItem key={option} value={option}>
            {ROLE_NAMES[option]}
          </SelectItem>
        ))}
        <p className="border-t px-2 pt-2 pb-1 text-helper text-pretty text-muted-foreground">{ROLE_COPY.note}</p>
      </SelectContent>
    </Select>
  );
}
