// The in-app user guide. Each step quotes the UI labels and API rules it describes, so update
// it in the same change as the screen or rule.
import type { UserRole } from "@/shared/api/generated/model";

export type GuideSection = {
  id: string;
  title: string;
  summary: string;
  roles: UserRole[];
  steps: string[];
  notes?: string[];
  link?: { href: string; label: string };
};

const EVERYONE: UserRole[] = ["owner", "admin", "certification", "marketing"];
const CERTIFICATION: UserRole[] = ["owner", "admin", "certification"];
const MANAGERS: UserRole[] = ["owner", "admin"];

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "akun",
    title: "Masuk dan mengelola akun",
    summary: "Akun dibuat lewat undangan dari Owner atau Admin perusahaan Anda.",
    roles: EVERYONE,
    steps: [
      "Buka tautan di email undangan, buat kata sandi, lalu pilih “Aktifkan akun”. Tautan berlaku 7 hari.",
      "Selanjutnya masuk dengan email dan kata sandi Anda di halaman “Masuk”.",
      "Lupa kata sandi: pilih “Lupa kata sandi?”, isi email, lalu buka tautan yang dikirim. Tautan berlaku 1 jam.",
      "Ganti kata sandi: buka “Pengaturan”, isi “Ganti kata sandi”. Sesi di perangkat lain akan ditutup.",
      "Keluar: buka menu akun (inisial nama Anda), lalu pilih “Keluar”.",
    ],
    notes: [
      "Kata sandi 8–128 karakter, berisi minimal satu huruf dan satu angka.",
      "Setelah 5 kali gagal masuk, tunggu 15 menit. Sesi berakhir otomatis setelah 12 jam.",
    ],
    link: { href: "/settings", label: "Buka Pengaturan" },
  },
  {
    id: "dasbor",
    title: "Membaca Dasbor",
    summary: "Ringkasan jumlah kandidat di setiap tahap.",
    roles: EVERYONE,
    steps: [
      "Lihat kartu di bagian atas: CV disaring, kandidat layak, cocok dengan asesor, lead potensial, dan WhatsApp terkirim (simulasi).",
      "Ikuti “Alur kerja AI” untuk melihat jumlah dari penyaringan sampai keterlibatan.",
      "Periksa “Keputusan AI terbaru” untuk kandidat terakhir beserta kelayakan dan asesor yang cocok.",
      "Tim sertifikasi: pilih kartu di “Wawasan AI” untuk langsung ke pekerjaan yang menunggu.",
    ],
    link: { href: "/dashboard", label: "Buka Dasbor" },
  },
  {
    id: "asesor",
    title: "Menyiapkan database asesor",
    summary: "Isi asesor lebih dulu, agar kandidat yang layak langsung mendapat rekomendasi.",
    roles: CERTIFICATION,
    steps: [
      "Buka “Asesor”, lalu pilih “Tambah asesor”.",
      "Cara cepat: di tab “Upload CV”, pilih berkas PDF, DOCX, atau TXT (maksimal 5 MB), lalu pilih “Buat dari CV”.",
      "Cara manual: di tab “Isi manual”, lengkapi data, kapasitas, dan ketersediaan, lalu pilih “Simpan”.",
      "Untuk banyak asesor: pilih “Unduh template impor”, isi berkasnya, lalu pilih “Impor Excel / CSV”.",
      "Di dialog impor, periksa pemetaan kolom, pilih “Validasi”, perbaiki baris yang bermasalah, lalu pilih “Konfirmasi impor”.",
      "Buka profil asesor dan pilih “Ubah data” untuk memperbaiki data, kapasitas, atau status aktif.",
    ],
    notes: [
      "Asesor yang dibuat dari CV mendapat kapasitas 10 dan status Tersedia. Periksa profilnya setelah dibuat.",
      "Impor baru tersimpan setelah konfirmasi. Email yang sudah terdaftar dihitung duplikat dan harus dibuang dari berkas.",
      "Unggah CV asesor agar CV-nya dapat dibandingkan dengan CV kandidat.",
    ],
    link: { href: "/assessors", label: "Buka Asesor" },
  },
  {
    id: "kandidat",
    title: "Menambah dan menyaring kandidat",
    summary: "Setiap kandidat baru langsung disaring dan, bila layak, dicocokkan dengan asesor.",
    roles: CERTIFICATION,
    steps: [
      "Buka “Kandidat”, lalu pilih “Tambah kandidat”.",
      "Disarankan bila datanya harus tepat: pilih tab “Isi manual”. Unggah berkas CV (opsional) untuk mengisi “Teks CV”, lengkapi data, lalu pilih “Simpan & saring”.",
      "Cara cepat: di tab “Upload CV”, pilih berkas CV, lalu pilih “Buat & saring”.",
      "Buka nama kandidat untuk melihat “Hasil penyaringan AI”: skor, persyaratan terpenuhi, dan yang masih kurang.",
      "Bila CV berubah, unggah berkas baru di “Berkas CV”. Kandidat otomatis disaring ulang.",
      "Pilih “Jalankan ulang analisis” untuk menghitung ulang penyaringan dan rekomendasi.",
    ],
    notes: [
      "Profil kandidat belum dapat diubah setelah disimpan. Pada “Upload CV”, data yang tidak ditemukan diisi nilai pengganti (misalnya “Tidak tercantum” atau pengalaman 0 tahun) dan sertifikasi menjadi CRMO.",
      "Syarat “Layak”: skor minimal 65, CV menyebut risiko atau audit, dan pengalaman minimal 5 tahun untuk CRMP/CRMA atau 2 tahun untuk skema lain.",
      "Hasil penyaringan adalah bantuan. Keputusan akhir tetap pada tim sertifikasi.",
    ],
    link: { href: "/candidates", label: "Buka Kandidat" },
  },
  {
    id: "pencocokan",
    title: "Menugaskan asesor",
    summary: "Sistem memberi rekomendasi, Anda yang menugaskan.",
    roles: CERTIFICATION,
    steps: [
      "Buka “Pencocokan AI”. Hanya kandidat yang layak yang muncul. Gunakan filter bila perlu.",
      "Pilih “Lihat alasan” untuk rincian skor, dan “Bandingkan CV” untuk melihat irisan kompetensi.",
      "Bila muncul “Data asesor berubah”, pilih “Hitung ulang” sebelum memutuskan.",
      "Pilih “Tugaskan” diikuti nama asesor, lalu konfirmasi.",
    ],
    notes: [
      "Skor 100 poin: spesialisasi 30, industri 20, sertifikasi 20, pengalaman 10, ketersediaan 10, kapasitas 10.",
      "Hanya rekomendasi teratas yang dapat ditugaskan. Asesor harus aktif, tersedia, dan masih punya kapasitas.",
      "Penugasan dari halaman kandidat (“Tugaskan asesor ini”) langsung berlaku tanpa dialog konfirmasi.",
    ],
    link: { href: "/matching", label: "Buka Pencocokan AI" },
  },
  {
    id: "lead",
    title: "Meneruskan kandidat ke marketing",
    summary: "Catat peluang pelatihan lanjutan untuk kandidat yang layak.",
    roles: CERTIFICATION,
    steps: [
      "Buka halaman kandidat, lalu lihat “Potensi bisnis”.",
      "Pilih “Buat lead marketing”, lalu periksa program, kanal, dan pesan yang disarankan.",
      "Pilih “Buat lead saja” untuk menyimpan, atau “Buat & teruskan ke marketing”.",
      "Lead yang belum diteruskan dapat dikirim kemudian lewat “Teruskan ke marketing”.",
    ],
    notes: [
      "Satu kandidat hanya punya satu lead, dan tidak ada pesan yang terkirim pada langkah ini.",
      "Menu kerja marketing (lead, kotak masuk, kampanye) saat ini belum ditampilkan.",
    ],
    link: { href: "/candidates", label: "Buka Kandidat" },
  },
  {
    id: "aktivitas",
    title: "Melihat log aktivitas",
    summary: "Jejak keputusan AI dan tindakan tim.",
    roles: EVERYONE,
    steps: [
      "Buka “Aktivitas” untuk melihat 500 kejadian terbaru.",
      "Kolom “Sumber” dan “Status” menunjukkan asal kejadian dan hasilnya.",
    ],
    link: { href: "/activity", label: "Buka Aktivitas" },
  },
  {
    id: "anggota",
    title: "Mengelola anggota tim",
    summary: "Undang rekan kerja dan atur perannya.",
    roles: MANAGERS,
    steps: [
      "Buka “Anggota”, lalu pilih “Undang anggota”.",
      "Isi nama, email, dan peran, lalu pilih “Kirim undangan”. Bila email gagal, salin tautan yang tampil.",
      "Buka menu titik tiga di samping anggota untuk mengubah peran, menonaktifkan, atau mengaktifkan akun.",
    ],
    notes: [
      "Tim Sertifikasi mengelola kandidat, asesor, dan pencocokan. Marketing melihat Dasbor, Aktivitas, Anggota, dan Pengaturan.",
      "Hanya Owner yang dapat menetapkan atau mengubah peran Owner. Peran dan status akun sendiri tidak dapat diubah.",
    ],
    link: { href: "/members", label: "Buka Anggota" },
  },
  {
    id: "pengaturan",
    title: "Instruksi AI dan sistem",
    summary: "Pengaturan khusus Owner dan Admin.",
    roles: MANAGERS,
    steps: [
      "Di “Pengaturan”, ubah teks pada “Instruksi AI”, lalu pilih “Simpan”.",
      "Pilih “Kembalikan bawaan” untuk membatalkan penyesuaian.",
      "Periksa “Log audit” untuk perubahan akun dan keamanan.",
      "Di “Sistem & integrasi”, lihat mesin AI dan status pengiriman yang dipakai.",
    ],
    notes: [
      "Tanpa kunci API OpenAI, mesin aturan yang menjawab. Pengiriman WhatsApp dan email kepada kandidat masih simulasi.",
      "“Reset data demo” (hanya mode demo) menghapus permanen kandidat, asesor, lead, pesan, dan aktivitas perusahaan.",
    ],
    link: { href: "/settings", label: "Buka Pengaturan" },
  },
];

/** The sections for what `role` can actually do. */
export function guideFor(role: UserRole): GuideSection[] {
  return GUIDE_SECTIONS.filter((section) => section.roles.includes(role));
}
