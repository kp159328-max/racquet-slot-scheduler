import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  blockInputSchema,
  bookingInputSchema,
  coachInputSchema,
  courtInputSchema,
} from "./booking";
import {
  adminAddBlock,
  adminAddCourt,
  adminDeleteCoach,
  adminRemoveBlock,
  adminSaveCoach,
  adminSetCourtMaintenance,
  adminSignIn,
  adminSignOut,
  cancelBookingForUser,
  createBookingForUser,
  loadAdminDashboard,
  loadCoaches,
  loadMyBookings,
  loadSchedule,
} from "./booking.server";

const idSchema = z.object({ id: z.uuid() });

export const getSchedule = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ date: z.string().max(10).optional() }).parse(d))
  .handler(async ({ data }) => loadSchedule(data.date));

export const createBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => bookingInputSchema.parse(d))
  .handler(async ({ data, context }) =>
    createBookingForUser(context.supabase, context.userId, data),
  );

export const getMyBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadMyBookings(context.supabase, context.userId));

export const cancelBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data, context }) =>
    cancelBookingForUser(context.supabase, context.userId, data.id),
  );

export const staffSignIn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => adminSignIn(data.password));

export const staffSignOut = createServerFn({ method: "POST" }).handler(async () => adminSignOut());

export const getAdminDashboard = createServerFn({ method: "GET" }).handler(async () =>
  loadAdminDashboard(),
);

export const addCourt = createServerFn({ method: "POST" })
  .inputValidator((d) => courtInputSchema.parse(d))
  .handler(async ({ data }) => adminAddCourt(data));

export const setCourtMaintenance = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ courtId: z.uuid(), maintenance: z.boolean() }).parse(d))
  .handler(async ({ data }) => adminSetCourtMaintenance(data.courtId, data.maintenance));

export const addBlock = createServerFn({ method: "POST" })
  .inputValidator((d) => blockInputSchema.parse(d))
  .handler(async ({ data }) => adminAddBlock(data));

export const removeBlock = createServerFn({ method: "POST" })
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data }) => adminRemoveBlock(data.id));

export const getCoaches = createServerFn({ method: "GET" }).handler(async () => loadCoaches());

export const saveCoach = createServerFn({ method: "POST" })
  .inputValidator((d) => coachInputSchema.parse(d))
  .handler(async ({ data }) => adminSaveCoach(data));

export const deleteCoach = createServerFn({ method: "POST" })
  .inputValidator((d) => idSchema.parse(d))
  .handler(async ({ data }) => adminDeleteCoach(data.id));
