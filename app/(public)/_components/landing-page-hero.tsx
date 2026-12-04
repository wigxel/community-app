"use client";
import { Button } from "@hyperbridge/ui";
// @ts-expect-error No declaration file yet
import { Type } from "@wigxel/react-components/lib/typography";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Balancer } from "react-wrap-balancer";
import { Container } from "~/components/layouts/container";

export type LandingHeroProps = { showcase: ReactNode };

export function LandingHero(props: LandingHeroProps) {
  return (
    <Container
      level="max"
      className="flex min-h-[80svh] flex-col items-start gap-8 py-8 md:min-h-[40svh] md:flex-row md:py-32"
    >
      <div className="order-1 flex-1 lg:pl-12">
        <div className="flex flex-1 flex-col gap-4 lg:py-12">
          <h1 className="text-4xl font-bold tracking-tighter text-balance lg:text-6xl">
            <Balancer>
              Show your best works <br /> in a{" "}
              <span className="text-accent-foreground">
                <Type values={["professional", "creative"]} speed={100} />
              </span>{" "}
              way
            </Balancer>
          </h1>

          <p className="text-muted-foreground max-w-md text-base text-balance">
            Browse real design and development work from local talents. We make
            it easy to find the right locals for the jobs
          </p>

          <div className="mt-8 flex">
            <Link href="/auth/sign-in">
              <Button size="lg" className="h-auto! py-2 md:py-3">
                Get Started <ArrowRight />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="relative order-0 aspect-video w-full flex-1 md:order-2">
        {props.showcase}
      </div>
    </Container>
  );
}
