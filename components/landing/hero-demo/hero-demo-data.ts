import type { MdxDoc, MdxDocSection } from "../landing-mdx-editor";

/** Acme board deck shown in the landing hero. One source for editor + slides. */

export const ACME_DECK = {
  title: "Acme Corp Board Update",
  description: "Executive summary for the quarterly board presentation.",
  date: "2026-10-14",
} as const;

export const ACME_SNAPSHOT = {
  heading: "Q3 Results Snapshot",
  summary: "Our strongest quarter yet, led by enterprise growth.",
  bullets: [
    "Revenue reached $24.8M, up 18% quarter over quarter",
    "Gross margin improved from 61% to 64%",
    "Enterprise retention held at 96%",
    "Next quarter focus: launch EU expansion playbook",
  ],
} as const;

export const ACME_REVENUE = {
  heading: "Revenue By Quarter",
  description: "Last Four Quarters ($M).",
} as const;

/**
 * The four quarters up to the one being reported, oldest first. Each label
 * carries its year so Q4 of last year does not read as out of order.
 */
export const ACME_CHART_BARS = [
  { id: "q4-2025", label: "Q4 '25", value: 18.2 },
  { id: "q1-2026", label: "Q1 '26", value: 19.6 },
  { id: "q2-2026", label: "Q2 '26", value: 21.0 },
  { id: "q3-2026", label: "Q3 '26", value: 24.8 },
] as const;

export interface HeroSection extends MdxDocSection {
  readonly id: "snapshot" | "revenue";
}

/** File metadata. Shown in the editor, but never rendered as a slide. */
export const HERO_FRONTMATTER: readonly string[] = [
  "---",
  `title: ${ACME_DECK.title}`,
  `description: ${ACME_DECK.description}`,
  `date: ${ACME_DECK.date}`,
  "---",
  "",
];

/** The deck's MDX content: one slide per heading, down to the next one. */
export const HERO_SECTIONS: readonly HeroSection[] = [
  {
    id: "snapshot",
    label: "Snapshot",
    lead: [],
    lines: [
      `# ${ACME_SNAPSHOT.heading}`,
      "",
      ACME_SNAPSHOT.summary,
      "",
      ...ACME_SNAPSHOT.bullets.map((bullet) => `- ${bullet}`),
    ],
  },
  {
    id: "revenue",
    label: "Revenue",
    lead: [""],
    lines: [
      `## ${ACME_REVENUE.heading}`,
      "",
      ACME_REVENUE.description,
      "",
      "<RevenueChart />",
    ],
  },
];

/** The hero's whole MDX file, as the editor shows it. */
export const HERO_DOC: MdxDoc = {
  frontmatter: HERO_FRONTMATTER,
  sections: HERO_SECTIONS,
};
