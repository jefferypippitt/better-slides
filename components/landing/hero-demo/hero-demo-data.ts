/** Acme board deck shown in the landing hero. One source for Markdown + slides. */

/** Revenue in $M, oldest first, up to the quarter being reported. */
export const ACME_QUARTERS = [
  { quarter: "Q4 '24", revenue: 13.1 },
  { quarter: "Q1 '25", revenue: 14.0 },
  { quarter: "Q2 '25", revenue: 15.2 },
  { quarter: "Q3 '25", revenue: 16.4 },
  { quarter: "Q4 '25", revenue: 18.2 },
  { quarter: "Q1 '26", revenue: 19.6 },
  { quarter: "Q2 '26", revenue: 21.0 },
  { quarter: "Q3 '26", revenue: 24.8 },
] as const;

/**
 * The hero deck, as the Markdown lines typed onto each slide: a board update
 * given just after Q3 closes. Its growth figures come from ACME_QUARTERS, so
 * change them together. Every line is its own block (list items join up), so
 * the blank lines a file has between blocks are left out: on the slide they
 * are its spacing.
 */
export const HERO_SLIDES = [
  {
    id: "results",
    lines: [
      "## Q3 2026 Results",
      "Revenue grew **18%** to **$24.8M**, a record quarter.",
      "- Gross margin: **64%**, up from 61% in Q2",
      "- Enterprise retention: **96%**, same as Q2",
      "- New enterprise customers: **14**, up from 9",
      "- Enterprise share of revenue: **58%**, up from 54%",
    ],
  },
  {
    id: "revenue",
    lines: [
      "## Revenue By Quarter",
      "Up **51%** on Q3 last year, from $16.4M to $24.8M.",
      "<RevenueChart />",
    ],
  },
  {
    id: "priorities",
    lines: [
      "## Q4 Priorities",
      "Open the EU market and close Q4 at **$28M**.",
      "- **Germany:** launch in ~~December~~ November",
      "- **Sales:** sign the first five EU customers",
      "- **Hosting:** keep EU customer data in `eu-west-1`",
    ],
  },
] as const satisfies readonly {
  readonly id: string;
  readonly lines: readonly string[];
}[];
