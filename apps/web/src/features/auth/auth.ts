import { ApiError, errorMessage } from "@/shared/api/client";

export type AuthAlert = { title: string; body: string };

/** Wrong credentials and the 429 lockout get their own copy; anything else shows the API text. */
export function loginAlert(error: unknown): AuthAlert {
  if (error instanceof ApiError && error.status === 401)
    return {
      title: "Email atau kata sandi salah",
      body: "Periksa kembali, lalu coba lagi. Setelah beberapa kali gagal, akun dikunci sementara.",
    };
  if (error instanceof ApiError && error.status === 429)
    return { title: "Akun dikunci sementara", body: errorMessage(error, "Coba lagi nanti.") };
  return { title: "Belum bisa masuk", body: errorMessage(error, "Terjadi kesalahan. Coba lagi.") };
}

/** True when a token link is dead (unknown 404 or used/expired 410), not a network hiccup. */
export function isDeadLink(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 410);
}
