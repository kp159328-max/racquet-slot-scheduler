import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DatePicker } from "@/components/date-picker";
import { PageBand, RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  blockInputSchema,
  CLOSE_HOUR,
  courtInputSchema,
  formatDate,
  formatHour,
  formatSlot,
  SLOT_HOURS,
  SPORTS,
  sportLabel,
  type ActionResult,
} from "@/lib/booking";
import { adminDashboardQueryOptions } from "@/lib/booking-queries";
import {
  addBlock,
  addCourt,
  removeBlock,
  setCourtMaintenance,
  staffSignIn,
  staffSignOut,
} from "@/lib/booking.functions";

export const Route = createFileRoute("/admin")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adminDashboardQueryOptions),
  head: () => ({
    meta: [
      { title: "Staff panel — Rallypoint Arena" },
      { name: "description", content: "Admin and coach panel for Rallypoint Arena." },
      { property: "og:title", content: "Staff panel — Rallypoint Arena" },
      { property: "og:description", content: "Admin and coach panel for Rallypoint Arena." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

/** Runs a staff action, refreshes the panel and the public grid, and reports the outcome. */
function useStaffAction<TInput>(
  action: (input: { data: TInput }) => Promise<ActionResult>,
  successMessage: string,
  onDone?: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: TInput) => action({ data }),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["schedule"] }),
      ]);
      if (result.ok) {
        toast.success(successMessage);
        onDone?.();
      } else {
        toast.error(result.error);
      }
    },
    onError: () => toast.error("Something went wrong. Please try again."),
  });
}

function AdminPage() {
  const { data } = useSuspenseQuery(adminDashboardQueryOptions);
  return (
    <>
      <PageBand eyebrow="Admin & coaches" title="Staff panel">
        Add courts, reserve time for official coaching and take courts out of play for
        maintenance.
      </PageBand>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {data.authorized ? (
          <Dashboard today={data.today} courts={data.courts} blocks={data.blocks} />
        ) : (
          <SignInCard passwordSet={data.passwordSet} />
        )}
      </main>
    </>
  );
}

function SignInCard({ passwordSet }: { passwordSet: boolean }) {
  const queryClient = useQueryClient();
  const signIn = useServerFn(staffSignIn);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (value: string) => signIn({ data: { password: value } }),
    onSuccess: async (result) => {
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: () => setError("Something went wrong. Please try again."),
  });

  return (
    <div className="mx-auto max-w-sm rounded-2xl border bg-card p-6 shadow-xs">
      <h2 className="display-title text-2xl">Staff sign in</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {passwordSet
          ? "Enter the staff password to manage courts and schedules."
          : "The staff password has not been set up yet."}
      </p>
      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          if (password) mutation.mutate(password);
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="staff-password">Staff password</Label>
          <Input
            id="staff-password"
            type="password"
            autoComplete="current-password"
            value={password}
            maxLength={200}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-lg bg-booked-soft p-3 text-sm text-booked-ink">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={mutation.isPending || !password}>
          {mutation.isPending ? "Checking…" : "Open staff panel"}
        </Button>
      </form>
    </div>
  );
}

type Court = { id: string; name: string; sport: string; status: string };
type Block = {
  id: string;
  court_id: string;
  block_date: string;
  start_hour: number;
  kind: string;
  note: string;
};

function Dashboard(props: { today: string; courts: Court[]; blocks: Block[] }) {
  const queryClient = useQueryClient();
  const signOut = useServerFn(staffSignOut);
  const signOutMutation = useMutation({
    mutationFn: () => signOut(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => signOutMutation.mutate()}>
          Lock staff panel
        </Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <CourtsCard courts={props.courts} />
        <BlockForm today={props.today} courts={props.courts} />
      </div>
      <BlocksCard courts={props.courts} blocks={props.blocks} />
    </div>
  );
}

function Card(props: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
      <h2 className="display-title text-2xl">{props.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{props.description}</p>
      <div className="mt-5">{props.children}</div>
    </section>
  );
}

function CourtsCard({ courts }: { courts: Court[] }) {
  const setMaintenance = useServerFn(setCourtMaintenance);
  const create = useServerFn(addCourt);
  const [name, setName] = useState("");
  const [sport, setSport] = useState<string>("badminton");
  const [error, setError] = useState<string | null>(null);

  const maintenanceMutation = useStaffAction(setMaintenance, "Court updated");
  const addMutation = useStaffAction(create, "Court added", () => setName(""));

  return (
    <Card
      title="Courts"
      description="Switch a court to Under Maintenance to close every slot on it until you switch it back."
    >
      <ul className="divide-y">
        {courts.map((court) => (
          <li
            key={court.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">{court.name}</p>
              <p className="text-sm text-muted-foreground">
                {sportLabel(court.sport)} ·{" "}
                {court.status === "active" ? "Open for booking" : "Under maintenance"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Label htmlFor={`maintenance-${court.id}`} className="text-sm font-normal">
                Maintenance
              </Label>
              <Switch
                id={`maintenance-${court.id}`}
                aria-label={`${court.name} under maintenance`}
                checked={court.status !== "active"}
                disabled={maintenanceMutation.isPending}
                onCheckedChange={(checked) =>
                  maintenanceMutation.mutate({ courtId: court.id, maintenance: checked })
                }
              />
            </div>
          </li>
        ))}
      </ul>

      <form
        className="mt-5 space-y-3 border-t pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = courtInputSchema.safeParse({ name, sport });
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Check the court details");
            return;
          }
          setError(null);
          addMutation.mutate(parsed.data);
        }}
      >
        <h3 className="font-semibold">Add a new court</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="court-name">Court name</Label>
            <Input
              id="court-name"
              value={name}
              maxLength={40}
              placeholder="Badminton Court 3"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="court-sport">Sport</Label>
            <Select value={sport} onValueChange={setSport}>
              <SelectTrigger id="court-sport">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SPORTS.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={addMutation.isPending}>
          {addMutation.isPending ? "Adding…" : "Add court"}
        </Button>
      </form>
    </Card>
  );
}

function BlockForm({ today, courts }: { today: string; courts: Court[] }) {
  const create = useServerFn(addBlock);
  const [courtId, setCourtId] = useState(courts[0]?.id ?? "");
  const [date, setDate] = useState(today);
  const [startHour, setStartHour] = useState(SLOT_HOURS[0] ?? 6);
  const [endHour, setEndHour] = useState((SLOT_HOURS[0] ?? 6) + 1);
  const [kind, setKind] = useState("coaching");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useStaffAction(create, "Slots blocked", () => setNote(""));

  const endOptions = [];
  for (let h = startHour + 1; h <= CLOSE_HOUR; h++) endOptions.push(h);

  return (
    <Card
      title="Block time slots"
      description="Reserve specific hours for official coaching or maintenance. Players will see them in yellow."
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = blockInputSchema.safeParse({
            courtId,
            date,
            startHour,
            endHour,
            kind,
            note,
          });
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? "Check the details and try again");
            return;
          }
          setError(null);
          mutation.mutate(parsed.data);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="block-court">Court</Label>
            <Select value={courtId} onValueChange={setCourtId}>
              <SelectTrigger id="block-court">
                <SelectValue placeholder="Choose a court" />
              </SelectTrigger>
              <SelectContent>
                {courts.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Date</Label>
            <DatePicker
              value={date}
              min={today}
              onChange={setDate}
              label="Block date"
              className="w-full"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="block-from">From</Label>
            <Select
              value={String(startHour)}
              onValueChange={(v) => {
                const next = Number(v);
                setStartHour(next);
                if (endHour <= next) setEndHour(next + 1);
              }}
            >
              <SelectTrigger id="block-from">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SLOT_HOURS.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {formatHour(h)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="block-to">To</Label>
            <Select value={String(endHour)} onValueChange={(v) => setEndHour(Number(v))}>
              <SelectTrigger id="block-to">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {endOptions.map((h) => (
                  <SelectItem key={h} value={String(h)}>
                    {formatHour(h)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="block-kind">Reason</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger id="block-kind">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="coaching">Official coaching</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="block-note">Note for staff (optional)</Label>
            <Input
              id="block-note"
              value={note}
              maxLength={120}
              placeholder="Junior squad training"
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={mutation.isPending || !courtId}>
          {mutation.isPending ? "Blocking…" : "Block slots"}
        </Button>
      </form>
    </Card>
  );
}

function BlocksCard({ courts, blocks }: { courts: Court[]; blocks: Block[] }) {
  const remove = useServerFn(removeBlock);
  const mutation = useStaffAction(remove, "Block removed");
  const courtName = (id: string) => courts.find((c) => c.id === id)?.name ?? "Court";

  return (
    <Card
      title="Upcoming blocked slots"
      description="Remove a block to make the slot bookable again."
    >
      {blocks.length === 0 ? (
        <p className="text-sm text-muted-foreground">No slots are blocked from today onwards.</p>
      ) : (
        <ul className="divide-y">
          {blocks.map((b) => (
            <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {courtName(b.court_id)} · {formatDate(b.block_date)}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {formatSlot(b.start_hour)} ·{" "}
                  {b.kind === "coaching" ? "Official coaching" : "Maintenance"}
                  {b.note ? ` · ${b.note}` : ""}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                disabled={mutation.isPending}
                aria-label={`Remove block on ${courtName(b.court_id)}, ${formatDate(b.block_date)}, ${formatSlot(b.start_hour)}`}
                onClick={() => mutation.mutate({ id: b.id })}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
