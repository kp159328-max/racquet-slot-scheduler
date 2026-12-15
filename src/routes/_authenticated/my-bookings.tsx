import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { PageBand, RouteError, RouteNotFound } from "@/components/page-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { dateParts, formatDate, formatSlot, matchTypeLabel, sportLabel } from "@/lib/booking";
import { myBookingsQueryOptions } from "@/lib/booking-queries";
import { cancelBooking } from "@/lib/booking.functions";

export const Route = createFileRoute("/_authenticated/my-bookings")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myBookingsQueryOptions),
  head: () => ({
    meta: [
      { title: "My bookings — Rallypoint Arena" },
      { name: "description", content: "Your upcoming court reservations at Rallypoint Arena." },
      { property: "og:title", content: "My bookings — Rallypoint Arena" },
      {
        property: "og:description",
        content: "Your upcoming court reservations at Rallypoint Arena.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyBookings,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function MyBookings() {
  const { data: bookings } = useSuspenseQuery(myBookingsQueryOptions);
  const queryClient = useQueryClient();
  const cancel = useServerFn(cancelBooking);
  const mutation = useMutation({
    mutationFn: cancel,
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["schedule"] }),
      ]);
      if (result.ok) toast.success("Booking cancelled");
      else toast.error(result.error);
    },
    onError: () => toast.error("We couldn't cancel that booking. Please try again."),
  });

  return (
    <>
      <PageBand eyebrow="Your reservations" title="My bookings">
        Everything you have coming up. Plans changed? Cancel a booking to free the court.
      </PageBand>
      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
        {bookings.length === 0 ? (
          <div className="rounded-xl border bg-card p-10 text-center">
            <h2 className="display-title text-2xl">No upcoming bookings</h2>
            <p className="mt-2 text-muted-foreground">Reserve a court and it will show up here.</p>
            <Button asChild className="mt-5">
              <Link to="/book">Book a court</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {bookings.map((b) => {
              const p = dateParts(b.date);
              return (
                <li
                  key={b.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-xl border bg-card p-4 shadow-xs sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                >
                  <div className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-arena py-2 text-arena-foreground">
                    <span className="text-xs font-semibold uppercase text-ball">{p.weekday}</span>
                    <span className="display-title text-3xl">{p.day}</span>
                    <span className="text-xs">{p.month}</span>
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold">{b.courtName}</h2>
                    <p className="text-sm font-medium">{formatSlot(b.startHour)}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {sportLabel(b.sport)} · {matchTypeLabel(b.matchType)}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {b.playerName} · {b.phone}
                    </p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="outline"
                        className="col-span-2 sm:col-span-1"
                        disabled={mutation.isPending}
                        aria-label={`Cancel ${b.courtName} on ${formatDate(b.date)} at ${formatSlot(b.startHour)}`}
                      >
                        Cancel booking
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
                        <AlertDialogDescription>
                          {b.courtName} · {formatDate(b.date)} · {formatSlot(b.startHour)}. The slot
                          will be free for other players straight away.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction onClick={() => mutation.mutate({ data: { id: b.id } })}>
                          Yes, cancel
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
