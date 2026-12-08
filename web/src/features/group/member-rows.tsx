"use client";

import { Trash2, UserPlus } from "lucide-react";
import { useId } from "react";

import { IngredientPicker } from "@/components/forms/ingredient-picker";
import { RecipePicker } from "@/components/forms/recipe-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fillTemplate } from "@/content/copy";
import { GROUP_COPY } from "@/content/forms";
import { MAX_MEMBERS, type MemberDraft, newMember, nextMemberId } from "@/features/group/group-settings";

function MemberRow({
  member,
  canRemove,
  onChange,
  onRemove,
}: {
  member: MemberDraft;
  canRemove: boolean;
  onChange: (next: MemberDraft) => void;
  onRemove: () => void;
}) {
  const nameId = useId();
  const copy = GROUP_COPY.member;
  const displayName = member.name.trim() || copy.thisPerson;
  return (
    <li className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2">
      <div className="flex items-end gap-2 md:col-span-2">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor={nameId}>{copy.name}</Label>
          <Input
            id={nameId}
            value={member.name}
            maxLength={40}
            onChange={(event) => onChange({ ...member, name: event.target.value })}
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          disabled={!canRemove}
          aria-label={fillTemplate(copy.remove, { name: displayName })}
          onClick={onRemove}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
      <div className="md:col-span-2">
        <IngredientPicker
          label={copy.cantEat}
          value={member.excludedIngredients}
          onChange={(excludedIngredients) => onChange({ ...member, excludedIngredients })}
          placeholder={copy.cantEatPlaceholder}
          maxItems={20}
        />
      </div>
      <IngredientPicker
        label={copy.favouriteIngredient}
        value={member.likedIngredient ? [member.likedIngredient] : []}
        onChange={(liked) => onChange({ ...member, likedIngredient: liked[0] ?? null })}
        placeholder={copy.optional}
        maxItems={1}
      />
      <div className="flex flex-col gap-2">
        <span className="text-control font-medium">{copy.favouriteRecipe}</span>
        <RecipePicker
          label={fillTemplate(copy.favouriteRecipeLabel, { name: displayName })}
          value={member.likedRecipe}
          onChange={(likedRecipe) => onChange({ ...member, likedRecipe })}
        />
      </div>
    </li>
  );
}

export function MemberRows({ members, onChange }: { members: MemberDraft[]; onChange: (next: MemberDraft[]) => void }) {
  function replace(updated: MemberDraft) {
    onChange(members.map((member) => (member.id === updated.id ? updated : member)));
  }

  function remove(id: number) {
    onChange(members.filter((member) => member.id !== id));
  }

  function add() {
    const id = nextMemberId(members);
    onChange([...members, newMember(id, `Person ${id}`)]);
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3" aria-label={GROUP_COPY.member.peopleLabel}>
        {members.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            canRemove={members.length > 1}
            onChange={replace}
            onRemove={() => remove(member.id)}
          />
        ))}
      </ul>
      <Button variant="outline" className="self-start" disabled={members.length >= MAX_MEMBERS} onClick={add}>
        <UserPlus aria-hidden />
        {GROUP_COPY.member.add}
      </Button>
    </div>
  );
}
