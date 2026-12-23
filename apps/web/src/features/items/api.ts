import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getListItemsQueryKey,
  useCreateItem,
  useDeleteItem,
  useListItems,
  useUpdateItem,
} from "@/shared/api/generated";
import type { StatusFilter } from "./items";

/**
 * The item list for a search term and status tab; the previous result stays on screen while
 * typing. The API's `counts` ignore the status filter, so every tab keeps its number.
 */
export function useItemList(search: string, filter: StatusFilter) {
  const params = { ...(search && { search }), ...(filter !== "all" && { status: filter }) };
  return useListItems(params, { query: { placeholderData: keepPreviousData } });
}

/**
 * Item mutations stay pending until the item list has refetched. The global invalidation
 * (providers.tsx) does not wait, so without this a dialog closes while the list still shows
 * the old row (and a deleted item could be deleted twice).
 */
function useRefreshItems() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: getListItemsQueryKey() });
}

export function useCreateItemAndRefresh() {
  return useCreateItem({ mutation: { onSuccess: useRefreshItems() } });
}

export function useUpdateItemAndRefresh() {
  return useUpdateItem({ mutation: { onSuccess: useRefreshItems() } });
}

export function useDeleteItemAndRefresh() {
  return useDeleteItem({ mutation: { onSuccess: useRefreshItems() } });
}
