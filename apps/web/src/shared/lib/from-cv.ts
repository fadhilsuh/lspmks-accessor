export const CREATE_TABS = [
  { id: "upload", label: "Upload CV" },
  { id: "manual", label: "Isi manual" },
] as const;

export type CreateTab = (typeof CREATE_TABS)[number]["id"];

export const DEFAULT_CREATE_TAB: CreateTab = "upload";

/** Toast after a 1-click CV create, naming the extraction engine. */
export function extractionToast(kind: "candidate" | "assessor", engine: string): string {
  if (kind === "candidate") {
    return `Kandidat dibuat, disaring, dan dicocokkan. Profil diekstrak dengan ${engine}.`;
  }
  return `Asesor dibuat dari CV. Profil diekstrak dengan ${engine}.`;
}
