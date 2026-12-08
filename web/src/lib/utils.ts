import { createCn } from "cn/config";

export const TYPE_SCALE = [
  "label",
  "helper",
  "control",
  "body",
  "title",
  "section",
  "stat",
  "page",
  "display",
] as const;

export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: [...TYPE_SCALE] }] } },
});
