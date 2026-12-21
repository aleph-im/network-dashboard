import type { UseQueryResult } from "@tanstack/react-query";

/**
 * TanStack Query reports `isLoading = isPending && isFetching`. During SSR and
 * the hydration render the query has not started fetching yet, so `isLoading`
 * is false even though no data exists — components would render fake zeros /
 * empty states before the first client effect starts the request. Treating
 * any pending query (when enabled) as loading keeps the server HTML and the
 * hydrated first paint on the loader/skeleton instead.
 */
export function withPendingLoading<TData, TError>(
  query: UseQueryResult<TData, TError>,
  enabled = true,
): UseQueryResult<TData, TError> {
  // TanStack types `isLoading` as a literal tied to the result-status union;
  // the runtime override is a plain boolean reflecting pending state.
  return {
    ...query,
    isLoading: enabled && query.isPending,
  } as UseQueryResult<TData, TError>;
}
