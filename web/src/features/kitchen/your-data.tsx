"use client";

import { Download, Trash2 } from "lucide-react";
import { useState } from "react";

import { showToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fillTemplate } from "@/content/copy";
import { friendlyErrorMessage } from "@/content/errors";
import { KITCHEN_COPY } from "@/content/kitchen";
import { ROLE_NAMES } from "@/content/roles";
import { useClearUserData, userDataStore } from "@/lib/user-data/queries";
import type { SavingRole } from "@/lib/user-data/schemas";
import { localToday } from "@/lib/week";

const copy = KITCHEN_COPY.data;

async function downloadData(role: SavingRole): Promise<void> {
  const exported = await userDataStore().exportData(role);
  const blob = new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fillTemplate(copy.fileName, { role, date: localToday() });
  link.click();
  URL.revokeObjectURL(url);
}

function ConfirmClear({ role, onClose }: { role: SavingRole; onClose: () => void }) {
  const clearData = useClearUserData();
  const roleName = ROLE_NAMES[role];
  function confirm() {
    clearData.mutate(undefined, {
      onSuccess: () => {
        showToast(fillTemplate(copy.deleted, { role: roleName }));
        onClose();
      },
      onError: (error) => showToast(friendlyErrorMessage(error)),
    });
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{fillTemplate(copy.deleteTitle, { role: roleName })}</DialogTitle>
          <DialogDescription>{fillTemplate(copy.deleteBody, { role: roleName })}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={clearData.isPending}>
            {copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function YourData({ role }: { role: SavingRole }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-prose text-body text-pretty text-muted-foreground">
        {fillTemplate(copy.body, { role: ROLE_NAMES[role] })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={() => downloadData(role).catch((error: unknown) => showToast(friendlyErrorMessage(error)))}
        >
          <Download aria-hidden />
          {copy.download}
        </Button>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          <Trash2 aria-hidden />
          {copy.delete}
        </Button>
      </div>
      {confirming ? <ConfirmClear role={role} onClose={() => setConfirming(false)} /> : null}
    </div>
  );
}
