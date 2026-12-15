<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Arena-wide constants (name, time zone, opening hours, booking window), slot/date helpers and zod input schemas live in `src/lib/booking.ts`; never hard-code them elsewhere. Why: one place to change business rules, shared by client, server and tests.
- All data access goes through server functions in `src/lib/booking.functions.ts`, with logic in `src/lib/booking.server.ts`; components never query the database directly. Why: one audited path per rule.
- Double-booking is enforced by the database (partial unique index on confirmed bookings plus the `check_booking_allowed` / `check_block_allowed` triggers), not by app code. Why: two requests can race; only the database sees both.
- Visitors never read `bookings` or `slot_blocks` directly: the public grid uses the `get_booked_slots` / `get_blocked_slots` database functions, which return only court, hour and block kind. Why: player details and staff notes stay private.
- Player bookings run as the signed-in user (`requireSupabaseAuth` + `context.supabase`, RLS on `user_id`). Staff actions verify the encrypted `arena-session` cookie (`ADMIN_PASSWORD`, `SESSION_SECRET`) first and only then use the service-role client. Why: staff share one password and have no accounts.
- "Today" and "now" always come from the server in the arena's time zone and are passed to the client in loader data; dates and hours are formatted by the helpers in `booking.ts`, never with `Intl`/`toLocale*` in components. Why: avoids hydration mismatches and wrong days for visitors in other time zones.
- One auth listener only, in `src/routes/__root.tsx`; components read `useAuth()` from `src/hooks/use-auth.tsx`. Signed-in pages go under `src/routes/_authenticated/`.
- `bookings.device_id` is deprecated and unused; do not wire it back in.
- Arena rules live in `src/lib/arena-info.ts`; coaches live in the `coaches` table (no direct access; read on the server via `loadCoaches`, staff-only writes), loaded once by the root route loader for the footer. Why: staff edit coaches from the panel without a code change.
