import { describe, expect, it } from "vitest";

import {
  getSectionBody,
  hasSectionHeading,
  parseMarkdownSections,
} from "./sections";

describe("getSectionBody / hasSectionHeading", () => {
  it("strips the heading line from a headed section", () => {
    const [section] = parseMarkdownSections(
      "## The Idea\n\nExplain it.\n\n- one"
    );
    expect(section && hasSectionHeading(section)).toBe(true);
    expect(section && getSectionBody(section)).toBe("Explain it.\n\n- one");
  });

  it("keeps all content of the block before the first heading", () => {
    const [intro] = parseMarkdownSections("Opening line.\n\n## Next\n\nMore");
    expect(intro?.heading).toBe("Intro");
    expect(intro && hasSectionHeading(intro)).toBe(false);
    expect(intro && getSectionBody(intro)).toBe("Opening line.");
  });

  it("treats a real heading named Lead as a heading", () => {
    const [section] = parseMarkdownSections("## Lead\n\nBody text");
    expect(section?.id).toBe("lead");
    expect(section && hasSectionHeading(section)).toBe(true);
    expect(section && getSectionBody(section)).toBe("Body text");
  });
});
