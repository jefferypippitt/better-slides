import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";

import "./globals.css";
import { fontVariableClassNames } from "@/app/fonts";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.better-slides.com"),
  title: {
    default: "better-slides",
    template: "%s | better-slides",
  },
  description:
    "Build polished presentations in Markdown, embed live React widgets, and deliver with synced speaker notes on your phone.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.better-slides.com",
    siteName: "better-slides",
    description:
      "Build polished presentations in Markdown, embed live React widgets, and deliver with synced speaker notes on your phone.",
  },
  twitter: {
    card: "summary_large_image",
    description:
      "Build polished presentations in Markdown, embed live React widgets, and deliver with synced speaker notes on your phone.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  appleWebApp: {
    capable: true,
    title: "better-slides",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#171717" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      className={cn("antialiased", "font-sans", fontVariableClassNames)}
      lang="en"
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
