# Prompt untuk melanjutkan bersama Claude atau Gep

Salin teks di bawah ke sesi lanjutan. Prompt ini tidak dikirim otomatis.

---

Lanjutkan pengembangan Cukup dari kondisi terakhir dengan mengoperasikan Kiro di laptop saya. Jangan membuat ulang aplikasi.

Repo: `D:\Dion Folder\20_Ventures\Kiro\cukup`

Baca dahulu:
1. `docs\handoff\2026-11-28_GEP_TO_CLAUDE.md`
2. `.kiro\steering\` dan `.kiro\specs\superapp-v1\tasks.md`
3. `docs\spec-prompts\superapp-v1.md`
4. `docs\feedback\2026-11-27-superapp\design\12_REVISI_DAPUR_TUNDA_BELANJA.md`
5. Catatan terbaru `docs\HACKATHON_LOG.md`.

Kondisi saat orientasi Gep: Beranda dan engine/API schedule sudah ada. Kalender/editor Dapur dan integrasi Daftar belum ada. Task 2.4 punya file test tetapi belum terverifikasi; task 2.5 belum selesai. Jangan mengulang task yang benar-benar sudah selesai.

Periksa ulang status aktual: Kiro sebelumnya punya warning task queued dari sesi lama, UI branch feat/bento-ui* berbeda dari narasi Claude, dan usage meter Kiro Free 50/50. Jangan tekan Restore/Revert changes. Bila perlu mereset status antrean, pastikan tidak ada task aktif dan pahami bahwa itu bukan reset kode.

Typecheck baseline gagal pada frontend/src/app/modules.property.test.ts:20:51 (TS18048: p possibly undefined). Tes backend Gep terblokir cache uv (permission), bukan assertion failure. Selesaikan baseline dan validasi 2.4 lalu lanjut 2.5 sesuai spec. Status tes lama Claude bukan bukti working tree sekarang lulus.

Gunakan engine untuk semua perhitungan uang. Jaga isolasi demo/pribadi dan draft/saved. Dapur harus dapat dijelajahi tanpa onboarding panjang. Link Tunda opsional, http/https saja. Belanja tetap Segera termasuk URL langsung. Barangku/Jual hanya simulasi perangkat sampai backend tersedia.

Jangan deploy publik, merge, push main, menghapus perubahan lokal, mengubah izin, membeli resource atau meng-upgrade paket. Jalankan perubahan rutin dalam scope yang sudah jelas; tanyakan hanya blocker/keputusan yang benar-benar membutuhkan saya.

Setelah tiap kelompok task, perbarui HACKATHON_LOG dan buat/update laporan di docs/handoff/ agar saya dapat berpindah antara Gep dan Claude tanpa kehilangan konteks. Laporkan task selesai, file yang berubah, hasil test nyata, keterbatasan, dan task berikutnya. Jangan mengklaim pengujian atau tindakan UI yang belum dilakukan.
