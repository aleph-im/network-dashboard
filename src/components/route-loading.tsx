"use client";

import { Skeleton } from "@aleph-front/ds/ui/skeleton";
import { Spinner } from "@aleph-front/ds/ui/spinner";
import { routeTitle } from "@/lib/route-title";

type Props = {
  href: string;
};

/**
 * Immediate visual destination while Next.js fetches/compiles the route
 * chunk and RSC payload. Replacing the old page right away acknowledges the
 * click so users don't repeatedly click the menu thinking it was ignored.
 */
export function RouteLoading({ href }: Props) {
  const title = routeTitle(href);
  return (
    <div
      className="space-y-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div>
        <h1 className="text-4xl">{title}</h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-4" />
          Loading page…
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
