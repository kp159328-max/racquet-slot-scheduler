import { queryOptions } from "@tanstack/react-query";

import { getAdminDashboard, getMyBookings, getSchedule } from "./booking.functions";

export const scheduleQueryOptions = (date: string | undefined) =>
  queryOptions({
    queryKey: ["schedule", date ?? "today"],
    queryFn: () => getSchedule({ data: date ? { date } : {} }),
    staleTime: 10_000,
  });

export const myBookingsQueryOptions = queryOptions({
  queryKey: ["my-bookings"],
  queryFn: () => getMyBookings(),
});

export const adminDashboardQueryOptions = queryOptions({
  queryKey: ["admin-dashboard"],
  queryFn: () => getAdminDashboard(),
});
