import type { Metadata } from "next";
import CtaSlide from "@/components/landing/cta-slide";
import FaqSlide from "@/components/landing/faq-slide";
import FeaturesSlide from "@/components/landing/features-slide";
import HeroSlide from "@/components/landing/hero-slide";
import LandingScroll from "@/components/landing/landing-scroll";
import SolutionSlide from "@/components/landing/solution-slide";
import WhySlide from "@/components/landing/why-slide";
import WorkflowSlide from "@/components/landing/workflow-slide";

const SITE_DESCRIPTION =
  "Build polished presentations in Markdown, embed live React widgets, and deliver with synced speaker notes on your phone.";

export const metadata: Metadata = {
  title: { absolute: "better-slides" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.better-slides.com",
    siteName: "better-slides",
    title: "better-slides",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "better-slides",
    description: SITE_DESCRIPTION,
  },
  description: SITE_DESCRIPTION,
};

export default function LandingPage() {
  return (
    <LandingScroll>
      <HeroSlide />
      <WhySlide />
      <SolutionSlide />
      <WorkflowSlide />
      <FeaturesSlide />
      <FaqSlide />
      <CtaSlide />
    </LandingScroll>
  );
}
