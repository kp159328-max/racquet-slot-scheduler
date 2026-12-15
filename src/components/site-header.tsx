import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { ARENA_NAME } from "@/lib/booking";

const navLink =
  "shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-arena-muted transition-colors hover:text-arena-foreground";
const navLinkActive = "bg-arena-foreground/12 text-arena-foreground";

export function SiteHeader() {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="bg-arena text-arena-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <Logo className="size-8 shrink-0" />
          <span className="display-title truncate text-xl">{ARENA_NAME}</span>
        </Link>

        <nav
          aria-label="Main"
          className="order-last flex w-full flex-wrap items-center gap-1 lg:order-none lg:ml-4 lg:w-auto"
        >
          <Link
            to="/"
            className={navLink}
            activeProps={{ className: navLinkActive }}
            activeOptions={{ exact: true }}
          >
            Home
          </Link>
          <Link
            to="/book"
            className={navLink}
            activeProps={{ className: navLinkActive }}
            activeOptions={{ includeSearch: false }}
          >
            Book Court
          </Link>
          <Link to="/coaching-rules" className={navLink} activeProps={{ className: navLinkActive }}>
            Coaching &amp; Rules
          </Link>
          <Link to="/my-bookings" className={navLink} activeProps={{ className: navLinkActive }}>
            My Bookings
          </Link>
          <Link to="/admin" className={navLink} activeProps={{ className: navLinkActive }}>
            Staff Login
          </Link>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {auth.userId ? (
            <>
              <span className="hidden max-w-48 truncate text-sm text-arena-muted md:inline">
                {auth.email}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                className="text-arena-foreground hover:bg-arena-foreground/12 hover:text-arena-foreground"
              >
                <LogOut />
                Sign out
              </Button>
            </>
          ) : auth.ready ? (
            <Button asChild size="sm" className="bg-ball text-ball-foreground hover:bg-ball/90">
              <Link to="/auth">Sign in</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
