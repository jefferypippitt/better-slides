"use client";

import { ArrowRightIcon, CaretDown } from "@phosphor-icons/react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import HeroDemoCanvas from "./hero-demo/hero-demo-canvas";
import SlideBar from "./slide-bar";

export default function HeroSlide() {
  return (
    <section className="landing-section sticky top-0 z-1 flex h-svh flex-col overflow-hidden border-border border-b bg-background">
      <SlideBar left="01 / 07" right="WELCOME" />

      <div className="relative flex flex-1 flex-col lg:flex-row">
        <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:flex-row">
          <div className="flex min-w-0 flex-1 items-center justify-center border-border border-b p-6 sm:p-8 lg:justify-end lg:border-b-0 lg:p-12 lg:pr-8">
            <div className="flex w-full max-w-2xl flex-col items-start gap-3 sm:gap-4">
              <h1 className="font-semibold text-[clamp(2.25rem,4.6vw,3.75rem)] text-foreground leading-[1.08] tracking-[-0.025em]">
                Better Slides
              </h1>
              <p className="text-base text-muted-foreground leading-relaxed sm:text-lg">
                Write your slides in Markdown and drop in TypeScript components
                wherever you need something interactive.
              </p>

              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <Link href="/sign-up">
                  <Button className="gap-2 font-medium" size="lg">
                    Get Started <ArrowRightIcon size={15} />
                  </Button>
                </Link>
                <Link href="/sign-in">
                  <Button className="font-medium" size="lg" variant="outline">
                    Sign In
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <div className="relative hidden min-w-0 flex-1 items-center justify-start p-6 sm:p-8 lg:flex lg:p-12 lg:pl-8">
            <HeroDemoCanvas />
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[480px] px-6 pb-8 sm:max-w-[660px] sm:px-8 sm:pb-10 lg:hidden">
          <HeroDemoCanvas compact />
        </div>
      </div>

      <SlideBar
        center
        left=""
        position="bottom"
        right={
          <span className="inline-flex items-center gap-1.5">
            SCROLL TO EXPLORE
            <CaretDown
              className="animation-duration-[1.6s] motion-safe:animate-bounce"
              size={12}
            />
          </span>
        }
      />
    </section>
  );
}
