"use client";

import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { ApiError } from "@/shared/api/client";
import { Toaster } from "@/shared/ui/sonner";

function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    // Every successful mutation marks the whole cache stale: on-screen queries refetch now,
    // the rest when they are next opened. No "mutation X changes query Y" map to forget.
    // Queries with `meta.keepOnMutation` (e.g. a token preview) are skipped: refetching after
    // the token is used would replace the page with a "dead link" state.
    // ponytail: extra refetches for active queries; narrow per mutation via `meta` if it gets heavy.
    mutationCache: new MutationCache({
      // Not returned: MutationCache awaits it, which would hold every mutation pending
      // until all on-screen queries finish refetching.
      onSuccess: () => {
        void queryClient.invalidateQueries({ predicate: (query) => !query.meta?.keepOnMutation });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // 4xx errors (permission, validation, expired session) do not change on retry.
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
          failureCount < 2,
      },
    },
  });
  return queryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
