import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="display-title text-3xl">This page didn't load</h1>
      <p className="mt-2 text-muted-foreground">Something went wrong. Please try again.</p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="display-title text-3xl">Page not found</h1>
      <Button asChild className="mt-6">
        <Link to="/">Back to the courts</Link>
      </Button>
    </div>
  );
}

export function PageBand(props: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <section className="arena-band">
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:pb-12 sm:pt-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-ball">{props.eyebrow}</p>
        <h1 className="display-title mt-2 text-5xl sm:text-6xl">{props.title}</h1>
        {props.children ? (
          <p className="mt-3 max-w-xl text-base text-arena-muted sm:text-lg">{props.children}</p>
        ) : null}
      </div>
    </section>
  );
}
