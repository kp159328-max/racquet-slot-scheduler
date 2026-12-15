import { z } from "zod";

// Shown until the owner gives the real name of the arena.
export const ARENA_NAME = "Rallypoint Arena";
// "Today", "now" and "upcoming" are always judged on the arena's clock, not the visitor's.
export const ARENA_TIMEZONE = "Asia/Kolkata";
export const OPEN_HOUR = 6;
export const CLOSE_HOUR = 22;
export const MAX_DAYS_AHEAD = 30;

/** Start hours of the bookable 1-hour slots: 6:00 AM is the first, 9:00 PM – 10:00 PM the last. */
export const SLOT_HOURS: readonly number[] = Array.from(
  { length: CLOSE_HOUR - OPEN_HOUR },
  (_, i) => OPEN_HOUR + i,
);

export const SPORTS = [
  { id: "badminton", label: "Badminton" },
  { id: "table_tennis", label: "Table Tennis" },
  { id: "tennis", label: "Lawn Tennis" },
] as const;
export type Sport = (typeof SPORTS)[number]["id"];

export function isSport(value: unknown): value is Sport {
  return SPORTS.some((s) => s.id === value);
}
export function sportLabel(sport: string): string {
  return SPORTS.find((s) => s.id === sport)?.label ?? sport;
}

export const MATCH_TYPES = [
  { id: "singles", label: "Singles", players: 2 },
  { id: "doubles", label: "Doubles", players: 4 },
] as const;
export type MatchType = (typeof MATCH_TYPES)[number]["id"];
export function matchTypeLabel(matchType: string): string {
  const m = MATCH_TYPES.find((t) => t.id === matchType);
  return m ? `${m.label} · ${m.players} players` : matchType;
}

export type BlockKind = "coaching" | "maintenance";
export type SlotState = "available" | "booked" | "coaching" | "maintenance" | "past";
export type ArenaNow = { date: string; hour: number };
export type ActionResult = { ok: true } | { ok: false; error: string };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? "AM" : "PM";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}:00 ${suffix}`;
}
export function formatSlot(startHour: number): string {
  return `${formatHour(startHour)} – ${formatHour(startHour + 1)}`;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function toUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const d = toUtcDate(value);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function addDays(date: string, days: number): string {
  const d = toUtcDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/** Formatted by hand so the server and every browser print exactly the same text. */
export function dateParts(date: string): { weekday: string; day: number; month: string } {
  const d = toUtcDate(date);
  return {
    weekday: WEEKDAYS[d.getUTCDay()] ?? "",
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()] ?? "",
  };
}
export function formatDate(date: string): string {
  const p = dateParts(date);
  return `${p.weekday}, ${p.day} ${p.month}`;
}

/** The current date and hour on the arena's clock. */
export function arenaNow(now: Date = new Date()): ArenaNow {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ARENA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) % 24 };
}

/** A slot can no longer be booked once its hour has started. */
export function isSlotPast(date: string, startHour: number, now: ArenaNow): boolean {
  return date < now.date || (date === now.date && startHour <= now.hour);
}
/** A booking stays "upcoming" until its hour is over. */
export function isUpcoming(date: string, startHour: number, now: ArenaNow): boolean {
  return date > now.date || (date === now.date && startHour >= now.hour);
}
export function isBookableDate(date: string, now: ArenaNow): boolean {
  return isValidDateString(date) && date >= now.date && date <= addDays(now.date, MAX_DAYS_AHEAD);
}

export function getSlotState(input: {
  courtStatus: string;
  blockKind?: string | undefined;
  booked: boolean;
  past: boolean;
}): SlotState {
  if (input.courtStatus !== "active") return "maintenance";
  if (input.blockKind === "maintenance") return "maintenance";
  if (input.blockKind === "coaching") return "coaching";
  if (input.booked) return "booked";
  if (input.past) return "past";
  return "available";
}

const dateSchema = z.string().refine(isValidDateString, "Pick a valid date");
const slotHourSchema = z.number().int().min(OPEN_HOUR).max(CLOSE_HOUR - 1);

export const bookingInputSchema = z.object({
  courtId: z.uuid(),
  date: dateSchema,
  startHour: slotHourSchema,
  playerName: z
    .string()
    .trim()
    .min(2, "Enter the player's name")
    .max(80, "Name must be under 80 characters"),
  phone: z
    .string()
    .trim()
    .min(3, "Enter a phone number or member ID")
    .max(30, "Must be under 30 characters")
    .regex(/^[0-9A-Za-z+\-\s()#/]+$/, "Use only letters, numbers, spaces and + - ( ) # /"),
  matchType: z.enum(["singles", "doubles"]),
});
export type BookingInput = z.infer<typeof bookingInputSchema>;

export const courtInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a court name")
    .max(40, "Name must be under 40 characters"),
  sport: z.enum(["badminton", "table_tennis", "tennis"]),
});

export const blockInputSchema = z
  .object({
    courtId: z.uuid(),
    date: dateSchema,
    startHour: slotHourSchema,
    endHour: z.number().int().min(OPEN_HOUR + 1).max(CLOSE_HOUR),
    kind: z.enum(["coaching", "maintenance"]),
    note: z.string().trim().max(120, "Note must be under 120 characters"),
  })
  .refine((v) => v.endHour > v.startHour, { message: "End time must be after the start time" });

export const coachInputSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Enter the coach's name").max(80, "Name must be under 80 characters"),
  sport: z.enum(["badminton", "table_tennis", "tennis"]),
  schedule: z.string().trim().max(80, "Days and hours must be under 80 characters"),
  phone: z
    .string()
    .trim()
    .max(30, "Phone must be under 30 characters")
    .regex(/^[0-9+\-\s()]*$/, "Use only numbers, spaces and + - ( )"),
  email: z
    .string()
    .trim()
    .max(255, "Email must be under 255 characters")
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address"),
});
export type CoachInput = z.infer<typeof coachInputSchema>;
