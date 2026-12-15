import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageBand, RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { ARENA_RULES } from "@/lib/arena-info";
import { sportLabel } from "@/lib/booking";
import { coachesQueryOptions } from "@/lib/booking-queries";

const DESCRIPTION =
  "Official coaching at the college sports arena, how to reach each coach, and the rules every player follows.";

export const Route = createFileRoute("/coaching-rules")({
  loader: ({ context }) => context.queryClient.ensureQueryData(coachesQueryOptions),
  head: () => ({
    meta: [
      { title: "Coaching & Rules — Rallypoint Arena" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Coaching & Rules — Rallypoint Arena" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CoachingRules,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function CoachingRules() {
  const { data: coaches } = useSuspenseQuery(coachesQueryOptions);
  return (
    <>
      <PageBand eyebrow="Play fair, train well" title="Coaching & Rules">
        How official coaching fits around open play, who to contact, and the rules that keep the
        arena fair for everyone.
      </PageBand>
      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:py-12">
        <section>
          <h2 className="display-title text-3xl">Official coaching</h2>
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-hold/60 bg-hold-soft p-4 text-hold-ink">
            <span className="mt-1 size-3 shrink-0 rounded-full bg-hold" />
            <p className="text-sm">
              Courts reserved for official coaching show in yellow on the booking page and cannot
              be booked. To join a coaching session, contact the coach for your sport below.
            </p>
          </div>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {coaches.map((coach) => (
              <li key={coach.id} className="rounded-2xl border bg-card p-5 shadow-xs">
                <p className="text-sm font-semibold uppercase tracking-wide text-primary">
                  {sportLabel(coach.sport)}
                </p>
                <h3 className="mt-1 text-xl font-semibold">{coach.name}</h3>
                {coach.schedule ? <p className="mt-1 text-sm font-medium">{coach.schedule}</p> : null}
                {coach.phone ? (
                  <a
                    href={`tel:${coach.phone.replace(/[^0-9+]/g, "")}`}
                    className="mt-3 block text-sm text-muted-foreground hover:text-foreground"
                  >
                    Phone: {coach.phone}
                  </a>
                ) : null}
                {coach.email ? (
                  <a
                    href={`mailto:${coach.email}`}
                    className="block break-all text-sm text-muted-foreground hover:text-foreground"
                  >
                    Email: {coach.email}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
          {coaches.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">Coach details will be added soon.</p>
          ) : null}
        </section>

        <section>
          <h2 className="display-title text-3xl">Arena rules</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-2">
            {ARENA_RULES.map((rule, i) => (
              <li
                key={rule}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border bg-card p-4"
              >
                <span className="display-title flex size-9 items-center justify-center rounded-full bg-arena text-lg text-ball">
                  {i + 1}
                </span>
                <p className="pt-1.5 text-sm">{rule}</p>
              </li>
            ))}
          </ol>
          <Button asChild className="mt-8">
            <Link to="/book">Book a court</Link>
          </Button>
        </section>
      </main>
    </>
  );
}
