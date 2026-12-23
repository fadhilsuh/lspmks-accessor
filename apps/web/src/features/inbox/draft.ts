export type Draft = { text: string; requestId: string };

/**
 * Editing the text starts a new request id; resending the same draft keeps it, so a retry after a
 * lost response never delivers twice.
 */
export function editDraft(text: string, newId: () => string = () => crypto.randomUUID()): Draft {
  return { text, requestId: newId() };
}
