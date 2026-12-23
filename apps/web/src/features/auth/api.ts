import { useQuery } from "@tanstack/react-query";
import { previewInvite, previewResetPassword } from "@/shared/api/generated";

// Token previews never refetch, not even after a mutation (meta.keepOnMutation, see
// providers.tsx): a refetch would swap the page under a half-filled form, and once the
// token is used it would turn into a dead link. The global retry already skips 4xx.
const PREVIEW_OPTIONS = {
  staleTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: false,
  meta: { keepOnMutation: true },
} as const;

// The previews are POST endpoints (the token stays out of URLs and access logs), so Orval
// generates mutations; reading them is a query, hence these wrappers.
export function useResetPreview(token: string) {
  return useQuery({
    queryKey: ["auth", "reset-preview", token],
    queryFn: ({ signal }) => previewResetPassword({ token }, { signal }),
    enabled: token !== "",
    ...PREVIEW_OPTIONS,
  });
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: ["auth", "invite-preview", token],
    queryFn: ({ signal }) => previewInvite({ token }, { signal }),
    enabled: token !== "",
    ...PREVIEW_OPTIONS,
  });
}
