import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/logo";
import { ARENA_RULES } from "@/lib/arena-info";
import { coachesQueryOptions } from "@/lib/booking-queries";
import { ARENA_NAME, CLOSE_HOUR, formatHour, OPEN_HOUR, sportLabel } from "@/lib/booking";

export function SiteFooter() {
  const { data: coaches } = useSuspenseQuery(coachesQueryOptions);
  return (
    <footer className="bg-arena text-arena-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1fr_1.4fr_1.2fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Logo className="size-8 shrink-0" />
            <span className="display-title text-xl">{ARENA_NAME}</span>
          </div>
          <p className="mt-3 text-sm text-arena-muted">
            College Sports Arena &amp; Court Booking. Open daily, {formatHour(OPEN_HOUR)} –{" "}
            {formatHour(CLOSE_HOUR)}.
          </p>
          <Link
            to="/book"
            className="mt-4 inline-block text-sm font-semibold text-ball underline-offset-4 hover:underline"
          >
            Book a court
          </Link>
        </div>

        <div>
          <h2 className="display-title text-lg text-ball">Arena rules</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-arena-muted">
            {ARENA_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        </div>

        <div>
          <h2 className="display-title text-lg text-ball">Coach contacts</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {coaches.map((coach) => (
              <li key={coach.id}>
                <p className="font-semibold">
                  {coach.name} · {sportLabel(coach.sport)}
                </p>
                {coach.schedule ? <p className="text-arena-muted">{coach.schedule}</p> : null}
                {coach.phone ? (
                  <a href={`tel:${coach.phone.replace(/[^0-9+]/g, "")}`} className="block text-arena-muted hover:text-arena-foreground">
                    {coach.phone}
                  </a>
                ) : null}
                {coach.email ? (
                  <a href={`mailto:${coach.email}`} className="block break-all text-arena-muted hover:text-arena-foreground">
                    {coach.email}
                  </a>
                ) : null}
              </li>
            ))}
            {coaches.length === 0 ? (
              <li className="text-arena-muted">Coach details will be added soon.</li>
            ) : null}
          </ul>
        </div>
      </div>
    </footer>
  );
}
