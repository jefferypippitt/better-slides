import { FERMI_PARADOX_MDX } from "./templates/fermi-paradox";
import { MARS_LETTER_MDX } from "./templates/mars-letter";
import { PHOTOSYNTHESIS_LESSON_MDX } from "./templates/photosynthesis-lesson";
import { QUARTERLY_REVIEW_MDX } from "./templates/quarterly-review";
import { SOURDOUGH_RECIPE_MDX } from "./templates/sourdough-recipe";
import { STARTUP_PITCH_MDX } from "./templates/startup-pitch";
import { TEAM_ONBOARDING_MDX } from "./templates/team-onboarding";
import { TECH_TALK_MDX } from "./templates/tech-talk";
import { WELCOME_MDX } from "./templates/welcome";

/**
 * A starter deck people can copy instead of starting empty, listed in the
 * sidebar's Templates panel. To add one, put its markdown in lib/templates/
 * and add an entry here.
 */
export interface DeckTemplate {
  /** Short grey line above the title on the template's card. */
  category: string;
  id: string;
  mdx: string;
  /** The card's label, and the title of a deck made from it. */
  title: string;
}

export const DECK_TEMPLATES: readonly DeckTemplate[] = [
  {
    id: "mars-letter",
    category: "Story",
    title: "The Mars Letter",
    mdx: MARS_LETTER_MDX,
  },
  {
    id: "fermi-paradox",
    category: "Article",
    title: "The Fermi Paradox",
    mdx: FERMI_PARADOX_MDX,
  },
  {
    id: "welcome",
    category: "Blog",
    title: "Welcome",
    mdx: WELCOME_MDX,
  },
  {
    id: "startup-pitch",
    category: "Pitch",
    title: "Seed Pitch",
    mdx: STARTUP_PITCH_MDX,
  },
  {
    id: "quarterly-review",
    category: "Report",
    title: "Q3 Product Review",
    mdx: QUARTERLY_REVIEW_MDX,
  },
  {
    id: "tech-talk",
    category: "Talk",
    title: "Feature Flags in Practice",
    mdx: TECH_TALK_MDX,
  },
  {
    id: "photosynthesis-lesson",
    category: "Lesson",
    title: "How Photosynthesis Works",
    mdx: PHOTOSYNTHESIS_LESSON_MDX,
  },
  {
    id: "team-onboarding",
    category: "Guide",
    title: "Your First Week",
    mdx: TEAM_ONBOARDING_MDX,
  },
  {
    id: "sourdough-recipe",
    category: "Recipe",
    title: "Weekend Sourdough",
    mdx: SOURDOUGH_RECIPE_MDX,
  },
];

export function getDeckTemplate(id: string): DeckTemplate | undefined {
  return DECK_TEMPLATES.find((template) => template.id === id);
}
