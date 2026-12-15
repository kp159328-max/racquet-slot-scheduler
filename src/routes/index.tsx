import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock, MousePointerClick } from "lucide-react";

import heroImage from "@/assets/arena-hero.jpg";
import badmintonImage from "@/assets/facility-badminton.jpg";
import tableTennisImage from "@/assets/facility-table-tennis.jpg";
import tennisImage from "@/assets/facility-tennis.jpg";
import { RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { CLOSE_HOUR, formatHour, OPEN_HOUR, SPORTS, type Sport } from "@/lib/booking";
import { scheduleQueryOptions } from "@/lib/booking-queries";

const DESCRIPTION =
  "Book badminton, table tennis and lawn tennis courts at the college sports arena. Open daily in 1-hour slots.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(scheduleQueryOptions(undefined)),
  head: () => ({
    meta: [
      { title: "College Sports Arena & Court Booking — Rallypoint Arena" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "College Sports Arena & Court Booking — Rallypoint Arena" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const FACILITY: Record<Sport, { image: string; blurb: string }> = {
  badminton: {
    image: badmintonImage,
    blurb: "Indoor courts for singles and doubles.",
  },
  table_tennis: {
    image: tableTennisImage,
    blurb: "Tables for singles and doubles matches.",
  },
  tennis: {
    image: tennisImage,
    blurb: "A full-size court for singles and doubles.",
  },
};

const STEPS = [
  { icon: CalendarDays, title: "Pick a day", text: "Choose any date in the next 30 days." },
  { icon: MousePointerClick, title: "Tap a green slot", text: "Green means the court is free." },
  { icon: Clock, title: "Play for an hour", text: "Your slot is held for you alone." },
];

function Home() {
  const { data } = useSuspenseQuery(scheduleQueryOptions(undefined));
  const timings = `${formatHour(OPEN_HOUR)} – ${formatHour(CLOSE_HOUR)}`;

  return (
    <>
      <section className="relative isolate overflow-hidden bg-arena text-arena-foreground">
        <img
          src={heroImage}
          alt=""
          fetchPriority="high"
          width={1792}
          height={1008}
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-arena via-arena/85 to-arena/30" />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24 lg:py-32">
          <p className="text-sm font-semibold uppercase tracking-widest text-ball">
            Open daily · {timings}
          </p>
          <h1 className="display-title mt-3 max-w-3xl text-5xl sm:text-7xl">
            College Sports Arena &amp; Court Booking
          </h1>
          <p className="mt-5 max-w-xl text-lg text-arena-muted">
            Badminton, table tennis and lawn tennis, all in one place. See what's free and reserve
            your hour in a few taps.
          </p>
          <Button
            asChild
            size="lg"
            className="mt-8 h-12 bg-ball px-8 text-base font-semibold text-ball-foreground hover:bg-ball/90"
          >
            <Link to="/book">
              Book a Court Now
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <h2 className="display-title text-4xl">Our facilities</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every court is bookable in 1-hour slots, seven days a week.
        </p>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {SPORTS.map((sport) => {
            const courts = data.courts.filter((c) => c.sport === sport.id);
            const facility = FACILITY[sport.id];
            return (
              <li
                key={sport.id}
                className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs"
              >
                <img
                  src={facility.image}
                  alt={`${sport.label} at the arena`}
                  loading="lazy"
                  width={1472}
                  height={1104}
                  className="aspect-[4/3] w-full object-cover"
                />
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="display-title text-2xl">{sport.label}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{facility.blurb}</p>
                  <dl className="mt-4 space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">Timings</dt>
                      <dd className="font-semibold">{timings}, daily</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">Courts</dt>
                      <dd className="text-right font-semibold">
                        {courts.length > 0 ? courts.map((c) => c.name).join(", ") : "Coming soon"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">Slot length</dt>
                      <dd className="font-semibold">1 hour</dd>
                    </div>
                  </dl>
                  <Button asChild variant="outline" className="mt-5 w-full">
                    <Link to="/book" search={{ sport: sport.id }}>
                      Book {sport.label}
                    </Link>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>

        <h2 className="display-title mt-16 text-4xl">How booking works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rounded-2xl border bg-card p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-arena text-ball">
                  <step.icon className="size-5" />
                </span>
                <h3 className="text-lg font-semibold">
                  {i + 1}. {step.title}
                </h3>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
