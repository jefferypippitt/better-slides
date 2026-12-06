import { describe, expect, it } from "vitest";

import type { CanvasBox } from "./decks";
import {
  findMissingWidgetNames,
  findWidgetTagNames,
  getWidgetBoxNames,
  removeWidgetTags,
  splitAttachedWidgets,
} from "./widget-boxes";

describe("splitAttachedWidgets", () => {
  it("moves a widget stored inside a section box into its own box", () => {
    const legacy: CanvasBox = {
      id: "box-1",
      kind: "section",
      sectionId: "the-idea",
      componentName: "Chart",
      x: 6,
      y: 8,
      w: 88,
      h: 84,
    };
    const [section, widget] = splitAttachedWidgets([legacy]);
    expect(section).toMatchObject({ id: "box-1", componentName: undefined });
    expect(widget).toMatchObject({
      id: "box-1-widget",
      kind: "component",
      componentName: "Chart",
      sectionId: "the-idea",
    });
    // Running it again changes nothing, so saved decks stay stable.
    const once = splitAttachedWidgets([legacy]);
    expect(splitAttachedWidgets(once)).toEqual(once);
  });

  it("leaves other boxes alone", () => {
    const boxes: CanvasBox[] = [
      { id: "a", kind: "section", sectionId: "s", x: 0, y: 0, w: 50, h: 50 },
      {
        id: "b",
        kind: "component",
        componentName: "Chart",
        x: 0,
        y: 0,
        w: 50,
        h: 50,
      },
    ];
    expect(splitAttachedWidgets(boxes)).toEqual(boxes);
  });
});

describe("getWidgetBoxNames", () => {
  it("lists each widget that has its own box once", () => {
    const boxes: CanvasBox[] = [
      {
        id: "a",
        kind: "component",
        componentName: "Chart",
        x: 0,
        y: 0,
        w: 10,
        h: 10,
      },
      {
        id: "b",
        kind: "component",
        componentName: "Chart",
        x: 0,
        y: 0,
        w: 10,
        h: 10,
      },
      {
        id: "c",
        kind: "section",
        sectionId: "s",
        componentName: "Old",
        x: 0,
        y: 0,
        w: 10,
        h: 10,
      },
    ];
    expect(getWidgetBoxNames(boxes)).toEqual(["Chart"]);
  });
});

describe("removeWidgetTags", () => {
  it("drops self-closing and paired uses of the named widgets only", () => {
    const mdx = [
      "Intro text.",
      "<WeightCalculator />",
      '<WeightCalculator unit="kg"/>',
      "<Chart>inner</Chart>",
      "<WeightCalculatorPro />",
      "Outro.",
    ].join("\n");
    expect(removeWidgetTags(mdx, ["WeightCalculator", "Chart"])).toBe(
      "Intro text.\n\n\n\n<WeightCalculatorPro />\nOutro."
    );
  });

  it("returns the text unchanged when no names are given", () => {
    expect(removeWidgetTags("Hello <Chart />", [])).toBe("Hello <Chart />");
  });
});

describe("findWidgetTagNames", () => {
  it("finds widgets used inline, not ones whose name is only a prefix", () => {
    const mdx = "Text\n<WeightCalculator />\n<Chart>x</Chart>\n<ChartPro />";
    expect(
      findWidgetTagNames(mdx, ["WeightCalculator", "Chart", "Missing"])
    ).toEqual(["WeightCalculator", "Chart"]);
    expect(findWidgetTagNames(mdx, ["Chart"])).toEqual(["Chart"]);
    expect(findWidgetTagNames("<ChartPro />", ["Chart"])).toEqual([]);
  });
});

describe("findMissingWidgetNames", () => {
  it("lists components used but not known, once each", () => {
    const mdx =
      "<Chart />\n\n<Callout>hi</Callout>\n\n<Chart data={1} />\n<Poll/>";
    expect(findMissingWidgetNames(mdx, ["Callout"])).toEqual(["Chart", "Poll"]);
  });

  it("ignores tags shown as code and lowercase HTML", () => {
    const mdx = "`<Inline />`\n\n```tsx\n<Fenced />\n```\n\n<div>x</div>";
    expect(findMissingWidgetNames(mdx, [])).toEqual([]);
  });
});
