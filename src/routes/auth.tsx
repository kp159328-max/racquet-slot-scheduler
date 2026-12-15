import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { RouteError, RouteNotFound } from "@/components/page-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in — Rallypoint Arena" },
      {
        name: "description",
        content: "Sign in or create an account to book courts at Rallypoint Arena.",
      },
      { property: "og:title", content: "Sign in — Rallypoint Arena" },
      {
        property: "og:description",
        content: "Sign in or create an account to book courts at Rallypoint Arena.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Mode = "signin" | "signup" | "forgot";

const emailSchema = z.string().trim().email("Enter a valid email address").max(255);
const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters");

const COPY: Record<Mode, { title: string; intro: string; submit: string }> = {
  signin: {
    title: "Sign in",
    intro: "Welcome back. Sign in to book courts and see your reservations.",
    submit: "Sign in",
  },
  signup: {
    title: "Create account",
    intro: "A free account keeps your bookings together on every device.",
    submit: "Create account",
  },
  forgot: {
    title: "Reset password",
    intro: "Enter your email and we'll send you a link to choose a new password.",
    submit: "Send reset link",
  },
};

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Once a session exists (just signed in, or already signed in), leave this page.
  useEffect(() => {
    if (auth.userId) router.history.replace(search.redirect ?? "/book");
  }, [auth.userId, router, search.redirect]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      setError(parsedEmail.error.issues[0]?.message ?? "Enter a valid email address");
      return;
    }
    if (mode !== "forgot") {
      const parsedPassword =
        mode === "signup" ? passwordSchema.safeParse(password) : z.string().min(1).safeParse(password);
      if (!parsedPassword.success) {
        setError(
          mode === "signup"
            ? (parsedPassword.error.issues[0]?.message ?? "Choose a password")
            : "Enter your password",
        );
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: parsedEmail.data,
          password,
        });
        if (err) {
          setError(
            err.message.toLowerCase().includes("confirm")
              ? "Please confirm your email first. Check your inbox for the link we sent."
              : "That email and password don't match. Please try again.",
          );
        }
      } else if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: parsedEmail.data,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (err) {
          setError(
            err.message.toLowerCase().includes("already")
              ? "An account with that email already exists. Try signing in."
              : "We couldn't create your account. Please check your details and try again.",
          );
        } else if (!data.session) {
          setNotice("Almost there. Check your email and click the link to confirm your account.");
          setPassword("");
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) setError("We couldn't send the reset link. Please try again in a moment.");
        else setNotice("If that email has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[mode];
  return (
    <main className="arena-band flex min-h-[calc(100vh-8rem)] items-start justify-center px-4 py-10 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-card p-6 text-card-foreground shadow-xl sm:p-8">
        <h1 className="display-title text-4xl">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{copy.intro}</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              maxLength={255}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {mode === "signin" ? (
                  <button
                    type="button"
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => switchMode("forgot")}
                  >
                    Forgot password?
                  </button>
                ) : null}
              </div>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                maxLength={72}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-lg bg-booked-soft p-3 text-sm text-booked-ink">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="rounded-lg bg-available-soft p-3 text-sm text-available-ink">
              {notice}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : copy.submit}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          {mode === "signin" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            className="font-semibold text-primary underline-offset-4 hover:underline"
            onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
          >
            {mode === "signin" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </div>
    </main>
  );
}
