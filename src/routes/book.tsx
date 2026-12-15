import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { DatePicker } from "@/components/date-picker";
import { PageBand, RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useAuth } from "@/hooks/use-auth";
import {
  addDays,
  bookingInputSchema,
  dateParts,
  formatDate,
  formatHour,
  formatSlot,
  getSlotState,
  isSlotPast,
  isSport,
  MATCH_TYPES,
  SLOT_HOURS,
  SPORTS,
  sportLabel,
  type MatchType,
  type SlotState,
} from "@/lib/booking";
import { scheduleQueryOptions } from "@/lib/booking-queries";
import { createBooking } from "@/lib/booking.functions";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  date: z.string().optional(),
  sport: z.string().optional(),
});

export const Route = createFileRoute("/book")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(scheduleQueryOptions(deps.date)),
  head: () => ({
    meta: [
      { title: "Book a court — Rallypoint Arena" },
      {
        name: "description",
        content:
          "See live availability for badminton, table tennis and lawn tennis courts and book a 1-hour slot in seconds.",
      },
      { property: "og:title", content: "Book a court — Rallypoint Arena" },
      {
        property: "og:description",
        content:
          "See live availability for badminton, table tennis and lawn tennis courts and book a 1-hour slot in seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Court = { id: string; name: string; sport: string; status: string };
type Selection = { court: Court; hour: number };

const SLOT_STYLE: Record<SlotState, string> = {
  available:
    "border-available/35 bg-available-soft text-available-ink hover:bg-available hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
  booked: "border-booked/30 bg-booked-soft text-booked-ink",
  coaching: "border-hold/60 bg-hold-soft text-hold-ink",
  maintenance: "border-hold/60 bg-hold-soft text-hold-ink",
  past: "border-transparent bg-muted text-muted-foreground/70",
};
const SLOT_LABEL: Record<SlotState, string> = {
  available: "Available",
  booked: "Booked",
  coaching: "Coaching",
  maintenance: "Maintenance",
  past: "Closed",
};

function BookPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery({
    ...scheduleQueryOptions(search.date),
    refetchInterval: 30_000,
  });
  const [selection, setSelection] = useState<Selection | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const sport = isSport(search.sport) ? search.sport : "all";
  const courts = data.courts.filter((c) => sport === "all" || c.sport === sport);
  const days = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDays(data.now.date, i)),
    [data.now.date],
  );
  const blockKinds = useMemo(
    () => new Map(data.blocks.map((b) => [`${b.court_id}:${b.start_hour}`, b.kind])),
    [data.blocks],
  );
  const bookedSlots = useMemo(
    () => new Set(data.booked.map((b) => `${b.court_id}:${b.start_hour}`)),
    [data.booked],
  );

  const sportTab = (active: boolean) =>
    cn(
      "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-card text-foreground hover:bg-accent",
    );

  return (
    <>
      <PageBand eyebrow="Open daily · 6:00 AM – 10:00 PM" title="Book your court">
        Pick a day and a sport, then tap any green slot to reserve it for an hour.
      </PageBand>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sport">
          <Link
            to="/book"
            search={(prev) => ({ ...prev, sport: undefined })}
            className={sportTab(sport === "all")}
          >
            All sports
          </Link>
          {SPORTS.map((s) => (
            <Link
              key={s.id}
              to="/book"
              search={(prev) => ({ ...prev, sport: s.id })}
              className={sportTab(sport === s.id)}
            >
              {s.label}
            </Link>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <div
            className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-1"
            role="group"
            aria-label="Date"
          >
            {days.map((day) => {
              const p = dateParts(day);
              const active = day === data.date;
              return (
                <Link
                  key={day}
                  to="/book"
                  search={(prev) => ({ ...prev, date: day })}
                  aria-label={formatDate(day)}
                  aria-current={active ? "date" : undefined}
                  className={cn(
                    "flex w-14 shrink-0 flex-col items-center rounded-xl border py-2 transition-colors",
                    active
                      ? "border-arena bg-arena text-arena-foreground"
                      : "border-border bg-card hover:bg-accent",
                  )}
                >
                  <span
                    className={cn(
                      "text-xs font-semibold uppercase",
                      active ? "text-ball" : "text-muted-foreground",
                    )}
                  >
                    {day === data.now.date ? "Today" : p.weekday}
                  </span>
                  <span className="display-title text-2xl">{p.day}</span>
                  <span className="text-xs">{p.month}</span>
                </Link>
              );
            })}
          </div>
          <DatePicker
            value={data.date}
            min={data.now.date}
            max={data.lastDate}
            onChange={(date) => void navigate({ to: ".", search: (prev) => ({ ...prev, date }) })}
            label="Pick another date"
            className="hidden shrink-0 sm:inline-flex"
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 className="display-title text-2xl">{formatDate(data.date)}</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <LegendItem className="bg-available" label="Available" />
            <LegendItem className="bg-booked" label="Booked" />
            <LegendItem className="bg-hold" label="Coaching / Maintenance" />
          </ul>
        </div>

        {courts.length === 0 ? (
          <p className="mt-6 rounded-xl border bg-card p-8 text-center text-muted-foreground">
            There are no {sport === "all" ? "" : `${sportLabel(sport)} `}courts to show yet.
          </p>
        ) : (
          <div
            className="mt-4 overflow-x-auto rounded-xl border bg-card shadow-xs"
            data-ready={ready}
            data-testid="slot-grid"
          >
            <div
              className="grid min-w-max gap-1.5 p-2 sm:p-3"
              style={{
                gridTemplateColumns: `4.25rem repeat(${courts.length}, minmax(7rem, 1fr))`,
              }}
            >
              <div className="sticky left-0 z-10 bg-card" />
              {courts.map((court) => (
                <div key={court.id} className="px-1 pb-1.5 pt-1 text-center">
                  <p className="text-sm font-semibold leading-tight">{court.name}</p>
                  <p className="text-xs text-muted-foreground">{sportLabel(court.sport)}</p>
                </div>
              ))}

              {SLOT_HOURS.map((hour) => (
                <SlotRow key={hour} hour={hour}>
                  {courts.map((court) => {
                    const key = `${court.id}:${hour}`;
                    const state = getSlotState({
                      courtStatus: court.status,
                      blockKind: blockKinds.get(key),
                      booked: bookedSlots.has(key),
                      past: isSlotPast(data.date, hour, data.now),
                    });
                    const className = cn(
                      "flex h-11 items-center justify-center rounded-lg border text-xs font-semibold transition-colors",
                      SLOT_STYLE[state],
                    );
                    return state === "available" ? (
                      <button
                        key={key}
                        type="button"
                        className={className}
                        aria-label={`Book ${court.name} at ${formatSlot(hour)}`}
                        onClick={() => setSelection({ court, hour })}
                      >
                        Available
                      </button>
                    ) : (
                      <div
                        key={key}
                        className={className}
                        aria-label={`${court.name} at ${formatSlot(hour)}: ${SLOT_LABEL[state]}`}
                      >
                        {SLOT_LABEL[state]}
                      </div>
                    );
                  })}
                </SlotRow>
              ))}
            </div>
          </div>
        )}
      </main>

      <BookingDialog selection={selection} date={data.date} onClose={() => setSelection(null)} />
    </>
  );
}

function LegendItem({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={cn("size-3 rounded-full", className)} />
      {label}
    </li>
  );
}

function SlotRow({ hour, children }: { hour: number; children: React.ReactNode }) {
  return (
    <>
      <div className="sticky left-0 z-10 flex h-11 items-center bg-card pr-2 text-xs font-semibold text-muted-foreground">
        {formatHour(hour)}
      </div>
      {children}
    </>
  );
}

function BookingDialog(props: { selection: Selection | null; date: string; onClose: () => void }) {
  const { selection, date, onClose } = props;
  const auth = useAuth();
  const queryClient = useQueryClient();
  const here = useRouterState({ select: (s) => s.location.href });
  const book = useServerFn(createBooking);
  const [playerName, setPlayerName] = useState("");
  const [phone, setPhone] = useState("");
  const [matchType, setMatchType] = useState<MatchType>("singles");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: book,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["schedule"] });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["my-bookings"] });
      toast.success("Court booked", {
        description: selection
          ? `${selection.court.name} · ${formatDate(date)} · ${formatSlot(selection.hour)}`
          : undefined,
      });
      setPlayerName("");
      setPhone("");
      setMatchType("singles");
      onClose();
    },
    onError: () => setFormError("We couldn't save your booking. Please try again."),
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selection) return;
    setFormError(null);
    const parsed = bookingInputSchema.safeParse({
      courtId: selection.court.id,
      date,
      startHour: selection.hour,
      playerName,
      phone,
      matchType,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "form");
        next[field] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate({ data: parsed.data });
  }

  return (
    <Dialog
      open={selection !== null}
      onOpenChange={(open) => {
        if (!open) {
          setErrors({});
          setFormError(null);
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="display-title text-2xl">
            {selection ? selection.court.name : "Book a court"}
          </DialogTitle>
          <DialogDescription>
            {selection ? `${formatDate(date)} · ${formatSlot(selection.hour)}` : ""}
          </DialogDescription>
        </DialogHeader>

        {!auth.userId ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sign in or create a free account to reserve this slot. Your bookings will then show
              up on any device.
            </p>
            <DialogFooter>
              <Button asChild className="w-full">
                <Link to="/auth" search={{ redirect: here }}>
                  Sign in to book
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="playerName">Player name</Label>
              <Input
                id="playerName"
                value={playerName}
                maxLength={80}
                autoComplete="name"
                onChange={(e) => {
                  setPlayerName(e.target.value);
                  setErrors((prev) => ({ ...prev, playerName: "" }));
                }}
                aria-invalid={Boolean(errors["playerName"])}
              />
              {errors["playerName"] ? (
                <p className="text-sm text-destructive">{errors["playerName"]}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone / ID</Label>
              <Input
                id="phone"
                value={phone}
                maxLength={30}
                autoComplete="tel"
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrors((prev) => ({ ...prev, phone: "" }));
                }}
                aria-invalid={Boolean(errors["phone"])}
              />
              {errors["phone"] ? (
                <p className="text-sm text-destructive">{errors["phone"]}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label id="matchTypeLabel">Match type</Label>
              <RadioGroup
                value={matchType}
                onValueChange={(v) => setMatchType(v === "doubles" ? "doubles" : "singles")}
                aria-labelledby="matchTypeLabel"
                className="grid grid-cols-2 gap-2"
              >
                {MATCH_TYPES.map((m) => (
                  <Label
                    key={m.id}
                    htmlFor={`match-${m.id}`}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border p-3",
                      matchType === m.id && "border-primary bg-accent",
                    )}
                  >
                    <RadioGroupItem value={m.id} id={`match-${m.id}`} />
                    <span>
                      <span className="block font-semibold">{m.label}</span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        {m.players} players
                      </span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </div>
            {formError ? (
              <p role="alert" className="rounded-lg bg-booked-soft p-3 text-sm text-booked-ink">
                {formError}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="submit" className="w-full" disabled={mutation.isPending}>
                {mutation.isPending ? "Booking…" : "Confirm booking"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
