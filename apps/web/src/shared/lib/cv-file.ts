export const CV_ACCEPT = ".pdf,.docx,.txt";
export const CV_MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED = new Set(["pdf", "docx", "txt"]);

/** Why a chosen CV file cannot be uploaded, or null when it looks acceptable. */
export function cvFileError(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED.has(extension)) return "Unggah CV dalam format PDF, DOCX, atau TXT.";
  if (file.size > CV_MAX_BYTES) return "Berkas CV maksimal 5 MB.";
  if (file.size === 0) return "Berkas CV kosong.";
  return null;
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/** Same-origin download so the session cookie is sent; the generated client expects JSON. */
export async function downloadCv(url: string, filename: string): Promise<void> {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) throw new Error("Berkas CV gagal diunduh.");
  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(href);
}
