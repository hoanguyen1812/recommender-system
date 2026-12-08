import { ICONS, type IconName } from "./icons.ts";

export class SafeHtml {
  readonly value: string;

  constructor(value: string) {
    this.value = value;
  }

  toString(): string {
    return this.value;
  }
}

export type Child = SafeHtml | string | number | null | undefined | false | readonly Child[];
type AttributeValue = string | number | boolean | null | undefined;
export type Attributes = Record<string, AttributeValue>;

const VOID_ELEMENTS = new Set(["img", "input", "br", "meta", "hr"]);

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function raw(markup: string): SafeHtml {
  return new SafeHtml(markup);
}

export function render(child: Child): string {
  if (child === null || child === undefined || child === false) {
    return "";
  }
  if (child instanceof SafeHtml) {
    return child.value;
  }
  if (Array.isArray(child)) {
    return child.map((item: Child) => render(item)).join("");
  }
  return escapeHtml(String(child));
}

function renderAttributes(attributes: Attributes): string {
  const parts: string[] = [];
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) {
      continue;
    }
    parts.push(value === true ? ` ${name}` : ` ${name}="${escapeHtml(String(value))}"`);
  }
  return parts.join("");
}

export function el(tag: string, attributes: Attributes = {}, ...children: Child[]): SafeHtml {
  const open = `<${tag}${renderAttributes(attributes)}>`;
  if (VOID_ELEMENTS.has(tag)) {
    return raw(open);
  }
  return raw(`${open}${render(children)}</${tag}>`);
}

export function fragment(...children: Child[]): SafeHtml {
  return raw(render(children));
}

export function iconSymbolId(name: IconName): string {
  return `i-${name}`;
}

export function icon(name: IconName, className = "icon"): SafeHtml {
  return raw(
    `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#${iconSymbolId(name)}"/></svg>`,
  );
}

export function iconSprite(): SafeHtml {
  const symbols = (Object.keys(ICONS) as IconName[]).map(
    (name) =>
      `<symbol id="${iconSymbolId(name)}" viewBox="0 0 24 24">${ICONS[name]}</symbol>`,
  );
  return raw(`<svg class="icon-sprite" aria-hidden="true" focusable="false">${symbols.join("")}</svg>`);
}
