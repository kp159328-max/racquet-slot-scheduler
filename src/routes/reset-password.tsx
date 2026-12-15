import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — Rallypoint Arena" },
      { name: "description", content: "Set a new password for your Rallypoint Arena account." },
      { property: "og:title", content: "Choose a new password — Rallypoint Arena" },
      {
        property: "og:description",
        content: "Set a new password for your Rallypoint Arena account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type LinkState = "checking" | "valid" | "invalid";

function ResetPassword() {
  const navigate = useNavigate();
  const [linkState, setLinkState] = useState<LinkState>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The emailed link arrives with type=recovery in the address; only then may a password be set.
  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => {
      setLinkState(isRecovery && data.session ? "valid" : "invalid");
    });
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8 || password.length > 72) {
      setError("Use between 8 and 72 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError("We couldn't update your password. Please request a new link and try again.");
      return;
    }
    toast.success("Password updated");
    await navigate({ to: "/" });
  }

  return (
    <main className="arena-band flex min-h-[calc(100vh-8rem)] items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-card p-6 text-card-foreground shadow-xl sm:p-8">
        <h1 className="display-title text-4xl">New password</h1>
        {linkState === "checking" ? (
          <p className="mt-3 text-sm text-muted-foreground">Checking your link…</p>
        ) : linkState === "invalid" ? (
          <>
            <p className="mt-3 text-sm text-muted-foreground">
              This reset link is no longer valid. Request a new one from the sign-in page.
            </p>
            <Button asChild className="mt-5 w-full">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                maxLength={72}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Repeat new password</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                maxLength={72}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            {error ? (
              <p role="alert" className="rounded-lg bg-booked-soft p-3 text-sm text-booked-ink">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
