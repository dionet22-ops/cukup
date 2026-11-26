# Acceptance dan rencana lima hari

## Urutan kerja
| Hari | Hasil |
|---|---|
| 1 | Petakan repo/route/engine/state; reproduksi C01–C03; perbaiki metrik dan skala porsi yang terbukti salah; tes relasi angka. |
| 2 | Lifecycle preview/active/terima/tolak/batalkan; persistence dan idempotency; menu/belanja mengikuti. |
| 3 | Layout desktop/mobile; Rencana, Bulan ini, detail, Uang; angka panjang dan status anggaran. |
| 4 | Bahasa, display names, sumber, landing, CTA keluarga demo terisolasi. |
| 5 | Tes/build, smoke browser, PWA/offline, screenshot fixture, demo dan laporan batas pengujian. |

## Kriteria selesai
| ID | Kriteria |
|---|---|
| A01 | Kartu uang punya definisi, periode, basis dan field engine yang benar. |
| A02 | Kuantitas/biaya bahan memakai satuan dan porsi sama; total sesuai aturan engine. |
| A03 | Preview tidak mengubah active plan. Terima memperbarui seluruh tampilan ke versi konsisten. |
| A04 | Tolak tidak mengubah rencana; klik ganda tidak menggandakan penghematan. |
| A05 | Batalkan menghasilkan rencana valid; keputusan dependen direcompute dengan aman. |
| A06 | Jika usulan belum menutup kekurangan anggaran, UI menyatakannya. |
| A07 | Nama menu, kuantitas, harga mengikuti perubahan aktif. |
| A08 | Tidak ada nominal terpotong/horizontal overflow pada viewport yang diuji. |
| A09 | Tidak ada key bahan/nomor slot/hash internal di alur utama. |
| A10 | Sumber mengikuti geografi/periode aktual; override pengguna punya provenance sendiri. |
| A11 | Demo fiktif tidak merusak atau membuka profil pribadi sebagai demo. |
| A12 | Loading/error/stale/offline/missing input jujur, tanpa angka palsu. |
| A13 | Website dan app punya layout sesuai fungsi; app dapat dipakai tanpa instalasi. |

## Matriks QA
### Responsive dan aksesibilitas
App: 360×800, 390×844, 768×1024, 1440×900.
Website: 390×844 dan 1440×900, plus breakpoint aktual bila relevan.
Zoom 200%, teks English, nominal panjang, keyboard focus, dialog focus, accessible names, measured contrast.
Bottom nav tidak menutup konten terakhir; safe area dan keyboard form diperiksa.

### Perilaku
- Daftar route diambil dari router aktual, bukan hanya daftar review.
- Semua jenis detail hidangan, setiap minggu, hari 29–31.
- Onboarding valid/invalid, minimal menu, anggaran tidak valid, income dilewati, edit profil.
- Harga lokal valid/invalid, unit, reset ke sumber, persistence dan recompute.
- Usulan diterima/ditolak/dibatalkan, tidak ada alternatif, kurang anggaran, kegagalan request, reload.
- Tunda kosong/berisi, nilai invalid, basis jam kerja hilang, tujuh hari selesai. Gunakan clock test, jangan ubah waktu OS.
- Bahasa meliputi menu, badge, display names, error, helper text.

### PWA — belum diverifikasi pada review awal
- Periksa manifest, icons, start_url, scope, display, routing aktual; jangan menebak scope.
- Uji installability pada secure context/browser target dan peluncuran standalone ke app.
- Refresh/deep link /app/rencana atau detail tidak 404 di hosting target.
- Offline sesudah online: data/cache yang tersedia berfungsi, harga terakhir dilabeli.
- Offline pertama kali tanpa cache: pesan keterbatasan, bukan spinner permanen.
- AI gagal/offline tidak memblokir angka deterministik yang tersedia.
- Reconnect/update service worker tidak menghapus profil/keputusan atau mencampur versi.
- Sesuaikan klaim marketing dengan kemampuan terverifikasi. Shell terbuka saja bukan offline pass.

## Tes yang bernilai
Prioritaskan invariant data, satuan/porsi, lifecycle, idempotency, persistence, dan error. Layout sederhana cukup inspeksi visual; jangan menambah tes yang hanya menyalin implementasi.

## Output Claude
1. Perilaku sebelum/sesudah dan file source yang diubah.
2. Status C01–C10: confirmed/fixed/not reproduced/deferred, beserta bukti.
3. Tes/build dijalankan dan hasil; sebutkan yang belum diuji.
4. Screenshot website desktop, Bulan ini mobile, Rencana mobile/desktop, Uang desktop menggunakan fixture.
5. Blocker, risiko, dan tindak lanjut di luar scope.
