import { describe, expect, it } from "vitest";

import {
  arenaNow,
  bookingInputSchema,
  formatSlot,
  getSlotState,
  isSlotPast,
  isUpcoming,
  SLOT_HOURS,
} from "@/lib/booking";

const validBooking = {
  courtId: "3f0c2c1e-8f0a-4b7e-9a51-0c3b9d0e7a11",
  date: "2026-12-20",
  startHour: 6,
  playerName: "Karan Patel",
  phone: "+91 98765 43210",
  matchType: "singles",
};

describe("time slots", () => {
  it("offers 1-hour slots from 6:00 AM to 10:00 PM", () => {
    expect(SLOT_HOURS).toHaveLength(16);
    expect(formatSlot(SLOT_HOURS[0] ?? -1)).toBe("6:00 AM – 7:00 AM");
    expect(formatSlot(SLOT_HOURS.at(-1) ?? -1)).toBe("9:00 PM – 10:00 PM");
  });

  it("rejects a booking outside opening hours", () => {
    expect(bookingInputSchema.safeParse({ ...validBooking, startHour: 5 }).success).toBe(false);
    expect(bookingInputSchema.safeParse({ ...validBooking, startHour: 22 }).success).toBe(false);
    expect(bookingInputSchema.safeParse({ ...validBooking, startHour: 21 }).success).toBe(true);
  });
});

describe("slot status", () => {
  const base = { courtStatus: "active", booked: false, past: false };
  it("shows a free slot as available", () => {
    expect(getSlotState(base)).toBe("available");
  });
  it("shows a taken slot as booked", () => {
    expect(getSlotState({ ...base, booked: true })).toBe("booked");
  });
  it("shows a coaching block as coaching", () => {
    expect(getSlotState({ ...base, blockKind: "coaching" })).toBe("coaching");
  });
  it("shows every slot of a court under maintenance as maintenance", () => {
    expect(getSlotState({ ...base, courtStatus: "maintenance" })).toBe("maintenance");
    expect(getSlotState({ ...base, blockKind: "maintenance" })).toBe("maintenance");
  });
  it("does not offer a slot whose hour has started", () => {
    expect(getSlotState({ ...base, past: true })).toBe("past");
  });
});

describe("booking form", () => {
  it("accepts only singles or doubles", () => {
    expect(bookingInputSchema.safeParse(validBooking).success).toBe(true);
    expect(bookingInputSchema.safeParse({ ...validBooking, matchType: "doubles" }).success).toBe(true);
    expect(bookingInputSchema.safeParse({ ...validBooking, matchType: "triples" }).success).toBe(false);
  });
  it("requires a player name and a phone or ID", () => {
    expect(bookingInputSchema.safeParse({ ...validBooking, playerName: " " }).success).toBe(false);
    expect(bookingInputSchema.safeParse({ ...validBooking, phone: "" }).success).toBe(false);
  });
});

describe("arena clock", () => {
  it("reads the date and hour in the arena's time zone", () => {
    expect(arenaNow(new Date("2026-12-15T20:30:00Z"))).toEqual({ date: "2026-12-16", hour: 2 });
  });
  it("treats a slot as past once its hour has started, and upcoming until it ends", () => {
    const now = { date: "2026-12-15", hour: 18 };
    expect(isSlotPast("2026-12-15", 18, now)).toBe(true);
    expect(isSlotPast("2026-12-15", 19, now)).toBe(false);
    expect(isUpcoming("2026-12-15", 18, now)).toBe(true);
    expect(isUpcoming("2026-12-15", 17, now)).toBe(false);
    expect(isUpcoming("2026-12-16", 6, now)).toBe(true);
  });
});

describe("coach details", () => {
  const coach = {
    name: "Coach Rajesh Sharma",
    sport: "badminton",
    schedule: "Mon–Sat, 6 AM – 10 AM",
    phone: "+91 98765 00001",
    email: "badminton.coach@college.edu",
  };
  it("accepts a coach with name, sport, phone and email", async () => {
    const { coachInputSchema } = await import("@/lib/booking");
    expect(coachInputSchema.safeParse(coach).success).toBe(true);
    expect(coachInputSchema.safeParse({ ...coach, phone: "", email: "" }).success).toBe(true);
  });
  it("rejects a coach without a name, with an unknown sport or a broken email", async () => {
    const { coachInputSchema } = await import("@/lib/booking");
    expect(coachInputSchema.safeParse({ ...coach, name: "" }).success).toBe(false);
    expect(coachInputSchema.safeParse({ ...coach, sport: "cricket" }).success).toBe(false);
    expect(coachInputSchema.safeParse({ ...coach, email: "not-an-email" }).success).toBe(false);
  });
});
