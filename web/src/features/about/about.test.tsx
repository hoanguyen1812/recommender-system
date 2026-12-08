import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { GLOSSARY, glossaryAnchor } from "@/content/glossary";
import { orderMethods } from "@/features/about/algorithm-cards";
import { GlossaryList } from "@/features/about/glossary-list";
import type { Algorithm } from "@/lib/api/schemas";

function algorithm(id: string, family: Algorithm["family"]): Algorithm {
  return { id, name: id, family, description: "", parameters: {}, useCases: ["pantry"] } as Algorithm;
}

describe("GlossaryList", () => {
  it("gives every entry the anchor that info tips link to", () => {
    const { container } = render(<GlossaryList />);
    for (const entry of GLOSSARY) {
      const hash = glossaryAnchor(entry.id).split("#")[1];
      expect(container.querySelector(`#${hash}`)).not.toBeNull();
    }
  });
});

describe("orderMethods", () => {
  it("lists real methods before yardsticks", () => {
    const ordered = orderMethods([
      algorithm("random", "baseline"),
      algorithm("content_based", "content_based"),
      algorithm("top_rated", "baseline"),
      algorithm("hybrid", "hybrid"),
    ]);
    expect(ordered.map((item) => item.id)).toEqual(["content_based", "hybrid", "random", "top_rated"]);
  });
});
