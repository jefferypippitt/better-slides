import { FERMI_PARADOX_MDX } from "./templates/fermi-paradox";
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
];

export function getDeckTemplate(id: string): DeckTemplate | undefined {
  return DECK_TEMPLATES.find((template) => template.id === id);
}
