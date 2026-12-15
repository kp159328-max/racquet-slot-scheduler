import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSession, setResponseHeader, updateSession } from "@tanstack/react-start/server";
import type { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

import {
  addDays,
  arenaNow,
  isBookableDate,
  isSlotPast,
  isUpcoming,
  MAX_DAYS_AHEAD,
  type ActionResult,
  type BookingInput,
  type CoachInput,
  type blockInputSchema,
  type courtInputSchema,
} from "./booking";

const ADMIN_SESSION_MS = 1000 * 60 * 60 * 12;

type ArenaSession = { adminUntil?: number };
type UserClient = SupabaseClient<Database>;

// Built per call: env is only readable inside a request on the server.
function sessionConfig() {
  return {
    password: process.env["SESSION_SECRET"]!,
    name: "arena-session",
    maxAge: 60 * 60 * 24 * 365,
    // SameSite=None so the session also works inside the embedded preview.
    cookie: { sameSite: "none" as const, secure: true, httpOnly: true, path: "/" },
  };
}

async function readSession(): Promise<ArenaSession> {
  const session = await getSession<ArenaSession>(sessionConfig());
  return session.data;
}

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

// ---------- Public schedule ----------

export async function loadSchedule(requestedDate: string | undefined) {
  const now = arenaNow();
  const date = requestedDate && isBookableDate(requestedDate, now) ? requestedDate : now.date;
  const sb = publicClient();
  const [courts, blocks, booked] = await Promise.all([
    sb.from("courts").select("id, name, sport, status").order("sort_order").order("name"),
    sb.rpc("get_blocked_slots", { p_date: date }),
    sb.rpc("get_booked_slots", { p_date: date }),
  ]);
  const error = courts.error ?? blocks.error ?? booked.error;
  if (error) {
    console.error("loadSchedule failed", error);
    throw new Error("Could not load the schedule");
  }
  return {
    date,
    now,
    lastDate: addDays(now.date, MAX_DAYS_AHEAD),
    courts: courts.data ?? [],
    blocks: blocks.data ?? [],
    booked: booked.data ?? [],
  };
}

// The coaches table has no public access rule: visitors get the list only through this
// function, which picks the columns the site shows.
export async function loadCoaches() {
  const { data, error } = await supabaseAdmin
    .from("coaches")
    .select("id, name, sport, schedule, phone, email")
    .order("sort_order")
    .order("name")
    .order("id")
    .limit(100);
  if (error) {
    // Shown in the footer of every page, so a failure here must not take the site down.
    console.error("loadCoaches failed", error);
    return [];
  }
  return data ?? [];
}

// ---------- Player bookings: run as the signed-in player, so access rules apply ----------

export async function createBookingForUser(
  supabase: UserClient,
  userId: string,
  input: BookingInput,
): Promise<ActionResult> {
  const now = arenaNow();
  if (!isBookableDate(input.date, now)) {
    return fail(`Bookings open up to ${MAX_DAYS_AHEAD} days ahead.`);
  }
  if (isSlotPast(input.date, input.startHour, now)) {
    return fail("That time has already passed. Please pick a later slot.");
  }

  const { error } = await supabase.from("bookings").insert({
    court_id: input.courtId,
    booking_date: input.date,
    start_hour: input.startHour,
    player_name: input.playerName,
    phone: input.phone,
    match_type: input.matchType,
    user_id: userId,
  });
  if (!error) return { ok: true };
  if (error.code === "23505") {
    return fail("Someone just booked that slot. Please pick another one.");
  }
  if (error.message.includes("SLOT_BLOCKED")) {
    return fail("That slot is reserved for coaching or maintenance.");
  }
  if (error.message.includes("SLOT_PAST")) {
    return fail("That time has already passed. Please pick a later slot.");
  }
  if (error.message.includes("COURT_UNAVAILABLE") || error.code === "23503") {
    return fail("That court is not available right now.");
  }
  console.error("createBooking failed", error);
  return fail("We couldn't save your booking. Please try again.");
}

export async function loadMyBookings(supabase: UserClient, userId: string) {
  const now = arenaNow();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, booking_date, start_hour, match_type, player_name, phone, court:courts(name, sport)")
    .eq("user_id", userId)
    .eq("status", "confirmed")
    .gte("booking_date", now.date)
    .order("booking_date")
    .order("start_hour")
    .order("id")
    .limit(200);
  if (error) {
    console.error("loadMyBookings failed", error);
    throw new Error("Could not load your bookings");
  }
  return (data ?? [])
    .filter((b) => isUpcoming(b.booking_date, b.start_hour, now))
    .map((b) => ({
      id: b.id,
      date: b.booking_date,
      startHour: b.start_hour,
      matchType: b.match_type,
      playerName: b.player_name,
      phone: b.phone,
      courtName: b.court?.name ?? "Court",
      sport: b.court?.sport ?? "",
    }));
}

export async function cancelBookingForUser(
  supabase: UserClient,
  userId: string,
  id: string,
): Promise<ActionResult> {
  const { data, error } = await supabase
    .from("bookings")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .eq("status", "confirmed")
    .select("id");
  if (error) {
    console.error("cancelBooking failed", error);
    return fail("We couldn't cancel that booking. Please try again.");
  }
  if (!data || data.length === 0) return fail("That booking was already cancelled.");
  return { ok: true };
}

// ---------- Admin & coach panel: staff are verified by the session cookie, then act with full access ----------

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= (ha[i] ?? 0) ^ (hb[i] ?? 0);
  return diff === 0;
}

async function isAdmin(): Promise<boolean> {
  const { adminUntil } = await readSession();
  return typeof adminUntil === "number" && adminUntil > Date.now();
}
const NOT_SIGNED_IN = "Your staff session has ended. Please sign in again.";

export async function adminSignIn(password: string): Promise<ActionResult> {
  const expected = process.env["ADMIN_PASSWORD"];
  if (!expected) return fail("The staff password has not been set up yet.");
  if (!(await safeEqual(password, expected))) return fail("That password is not correct.");
  await updateSession<ArenaSession>(sessionConfig(), { adminUntil: Date.now() + ADMIN_SESSION_MS });
  return { ok: true };
}

export async function adminSignOut(): Promise<ActionResult> {
  await updateSession<ArenaSession>(sessionConfig(), { adminUntil: 0 });
  return { ok: true };
}

export async function loadAdminDashboard() {
  setResponseHeader("Cache-Control", "no-store");
  if (!(await isAdmin())) {
    return { authorized: false as const, passwordSet: Boolean(process.env["ADMIN_PASSWORD"]) };
  }
  const now = arenaNow();
  const [courts, blocks] = await Promise.all([
    supabaseAdmin.from("courts").select("id, name, sport, status").order("sort_order").order("name"),
    supabaseAdmin
      .from("slot_blocks")
      .select("id, court_id, block_date, start_hour, kind, note")
      .gte("block_date", now.date)
      .order("block_date")
      .order("start_hour")
      .order("id")
      .limit(500),
  ]);
  const error = courts.error ?? blocks.error;
  if (error) {
    console.error("loadAdminDashboard failed", error);
    throw new Error("Could not load the staff panel");
  }
  return {
    authorized: true as const,
    today: now.date,
    courts: courts.data ?? [],
    blocks: blocks.data ?? [],
  };
}

export async function adminAddCourt(input: z.infer<typeof courtInputSchema>): Promise<ActionResult> {
  if (!(await isAdmin())) return fail(NOT_SIGNED_IN);
  const last = await supabaseAdmin
    .from("courts")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const sortOrder = (last.data?.[0]?.sort_order ?? 0) + 10;
  const { error } = await supabaseAdmin
    .from("courts")
    .insert({ name: input.name, sport: input.sport, sort_order: sortOrder });
  if (!error) return { ok: true };
  if (error.code === "23505") return fail("A court with that name already exists.");
  console.error("adminAddCourt failed", error);
  return fail("We couldn't add that court. Please try again.");
}

export async function adminSetCourtMaintenance(
  courtId: string,
  maintenance: boolean,
): Promise<ActionResult> {
  if (!(await isAdmin())) return fail(NOT_SIGNED_IN);
  const { error } = await supabaseAdmin
    .from("courts")
    .update({ status: maintenance ? "maintenance" : "active" })
    .eq("id", courtId);
  if (!error) return { ok: true };
  console.error("adminSetCourtMaintenance failed", error);
  return fail("We couldn't update that court. Please try again.");
}

export async function adminAddBlock(input: z.infer<typeof blockInputSchema>): Promise<ActionResult> {
  if (!(await isAdmin())) return fail(NOT_SIGNED_IN);
  if (input.date < arenaNow().date) return fail("Pick today or a later date.");
  const rows = [];
  for (let hour = input.startHour; hour < input.endHour; hour++) {
    rows.push({
      court_id: input.courtId,
      block_date: input.date,
      start_hour: hour,
      kind: input.kind,
      note: input.note,
    });
  }
  const { error } = await supabaseAdmin
    .from("slot_blocks")
    .upsert(rows, { onConflict: "court_id,block_date,start_hour", ignoreDuplicates: true });
  if (!error) return { ok: true };
  if (error.message.includes("SLOT_BOOKED")) {
    return fail("A player has already booked part of that time. Choose hours without a booking.");
  }
  console.error("adminAddBlock failed", error);
  return fail("We couldn't block those slots. Please try again.");
}

export async function adminRemoveBlock(id: string): Promise<ActionResult> {
  if (!(await isAdmin())) return fail(NOT_SIGNED_IN);
  const { error } = await supabaseAdmin.from("slot_blocks").delete().eq("id", id);
  if (!error) return { ok: true };
  console.error("adminRemoveBlock failed", error);
  return fail("We couldn't remove that block. Please try again.");
}

export async function adminSaveCoach(input: CoachInput): Promise<ActionResult> {
  if (!(await isAdmin())) return fail(NOT_SIGNED_IN);
  const values = {
    name: input.name,
    sport: input.sport,
    schedule: input.schedule,
    phone: input.phone,
    email: input.email,
  };
  if (input.id) {
    const { data, error } = await supabaseAdmin
      .from("coaches")
      .update(values)
      .eq("id", input.id)
      .select("id");
    if (!error && data && data.length > 0) return { ok: true };
    if (error) console.error("adminSaveCoach failed", error);
    return fail("We couldn't save that coach. Please try again.");
  }
  const last = await supabaseAdmin
    .from("coaches")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);
  const sortOrder = (last.data?.[0]?.sort_order ?? 0) + 10;
  const { error } = await supabaseAdmin.from("coaches").insert({ ...values, sort_order: sortOrder });
  if (!error) return { ok: true };
  console.error("adminSaveCoach failed", error);
  return fail("We couldn't add that coach. Please try again.");
}

export async function adminDeleteCoach(id: string): Promise<ActionResult> {
  if (!(await isAdmin())) return fail(NOT_SIGNED_IN);
  const { error } = await supabaseAdmin.from("coaches").delete().eq("id", id);
  if (!error) return { ok: true };
  console.error("adminDeleteCoach failed", error);
  return fail("We couldn't remove that coach. Please try again.");
}
