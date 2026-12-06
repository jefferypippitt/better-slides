import {
  DM_Sans,
  Fira_Code,
  Geist,
  Geist_Mono,
  Inter,
  JetBrains_Mono,
  Lora,
  Playfair_Display,
  Source_Serif_4,
  Space_Grotesk,
} from "next/font/google";

import { cn } from "@/lib/utils";

// App UI fonts. Also the default slide fonts ("geist", "geist-mono").
const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

// Slide fonts a deck can pick in the sidebar's Fonts menu. They are not
// preloaded: the browser only downloads a file once a slide uses that font.
// Each `variable` must match a `cssVar` in `lib/deck-typeset.ts`.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-slide-inter",
  preload: false,
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-slide-dm-sans",
  preload: false,
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-slide-space-grotesk",
  preload: false,
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-slide-lora",
  preload: false,
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-slide-playfair-display",
  preload: false,
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-slide-source-serif",
  preload: false,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-slide-jetbrains-mono",
  preload: false,
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  variable: "--font-slide-fira-code",
  preload: false,
});

/** Class names that declare every font's CSS variable; put them on `<html>`. */
export const fontVariableClassNames = cn(
  fontSans.variable,
  fontMono.variable,
  inter.variable,
  dmSans.variable,
  spaceGrotesk.variable,
  lora.variable,
  playfairDisplay.variable,
  sourceSerif.variable,
  jetbrainsMono.variable,
  firaCode.variable
);
