import { describe, expect, it } from "vitest";

import {
  advanceClickPosition,
  clickStepCount,
  getDeckClickStepCounts,
  joinClickSteps,
  noteForClickStep,
  splitClickSteps,
  stepCountsForSlides,
} from "./click-steps";
import { parseMarkdownSections } from "./sections";
import { generateSlidesFromSections } from "./slide-generation";
import { MARS_LETTER_MDX } from "./templates/mars-letter";

describe("splitClickSteps", () => {
  it("splits a slide on a line that is only +++", () => {
    expect(
      splitClickSteps("# Shipped\n\n- Templates\n+++\n- Phone notes")
    ).toEqual(["# Shipped\n\n- Templates", "- Phone notes"]);
  });

  it("drops a trailing marker and keeps a blank first beat", () => {
    expect(splitClickSteps("+++\n- Later\n+++")).toEqual(["", "- Later"]);
    expect(clickStepCount("+++\n- Later\n+++")).toBe(2);
  });

  it("leaves +++ inside a fenced code block", () => {
    const source = "```\n+++\n```\n+++\nAfter";
    expect(splitClickSteps(source)).toEqual(["```\n+++\n```", "After"]);
  });

  it("joins the beats back together for the editor", () => {
    expect(joinClickSteps("One\n+++\nTwo")).toBe("One\n\nTwo");
  });
});

describe("advanceClickPosition", () => {
  const counts = [1, 3, 2];

  it("reveals the next beat before the next slide", () => {
    expect(advanceClickPosition({ slide: 2, step: 0 }, "next", counts)).toEqual(
      { slide: 2, step: 1 }
    );
    expect(advanceClickPosition({ slide: 2, step: 2 }, "next", counts)).toEqual(
      { slide: 3, step: 0 }
    );
  });

  it("steps back onto the previous slide's last beat", () => {
    expect(advanceClickPosition({ slide: 3, step: 0 }, "prev", counts)).toEqual(
      { slide: 2, step: 2 }
    );
  });

  it("stops at either end of the deck", () => {
    expect(
      advanceClickPosition({ slide: 3, step: 1 }, "next", counts)
    ).toBeNull();
    expect(
      advanceClickPosition({ slide: 1, step: 0 }, "prev", counts)
    ).toBeNull();
  });
});

describe("noteForClickStep", () => {
  it("shows the beat that matches the click and the whole note otherwise", () => {
    expect(noteForClickStep("Say this\n+++\nThen this", 1)).toBe("Then this");
    expect(noteForClickStep("Say this", 1)).toBe("Say this");
    expect(noteForClickStep(null, 0)).toBeNull();
  });
});

describe("getDeckClickStepCounts", () => {
  it("counts markers in each markdown section", () => {
    expect(
      getDeckClickStepCounts({
        mdx: "# One\n\nA\n+++\nB\n\n# Two\n\nOnly",
        slides: [],
      })
    ).toEqual([2, 1]);
  });

  it("counts markers in canvas body boxes and ignores title boxes", () => {
    expect(
      getDeckClickStepCounts({
        mdx: "# One\n\nA\n+++\nB\n+++\nC",
        slides: [
          {
            canvasLayout: [
              {
                id: "title",
                kind: "section",
                sectionId: "one",
                textStyle: "title",
                x: 0,
                y: 0,
                w: 50,
                h: 20,
              },
              {
                id: "body",
                kind: "section",
                sectionId: "one",
                textStyle: "body",
                x: 0,
                y: 30,
                w: 80,
                h: 40,
              },
            ],
          },
        ],
      })
    ).toEqual([3]);
  });
});

describe("The Mars Letter template", () => {
  it("reveals the list one line at a time, then the photograph on the next click", () => {
    const sections = parseMarkdownSections(MARS_LETTER_MDX);
    const slides = generateSlidesFromSections(sections);
    expect(getDeckClickStepCounts({ mdx: MARS_LETTER_MDX, slides })).toEqual([
      3, 2,
    ]);
    const image = slides[1]?.canvasLayout.find((box) => box.kind === "image");
    expect(image?.step).toBe(1);
  });
});

describe("stepCountsForSlides", () => {
  it("pads a short list so later slides still advance", () => {
    expect(stepCountsForSlides([2], 3)).toEqual([2, 1, 1]);
  });
});
