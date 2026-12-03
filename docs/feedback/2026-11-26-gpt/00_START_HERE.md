# Cukup — handoff perbaikan untuk Claude
Tanggal: 26 November 2026. Bahasa kerja: Indonesia.

## Tujuan dan klarifikasi pemilik
- `/`: website marketing responsif, desktop harus terasa sebagai website penuh.
- `/app` dan turunannya: aplikasi web mobile-first yang bisa dipasang sebagai PWA. Tetap dapat dipakai melalui browser desktop tanpa instalasi.
- Jangan mengubah seluruh website menjadi tampilan HP atau memperlakukan PWA sebagai aplikasi native terpisah.

## Urutan baca
1. 01_BRIEF_PERBAIKAN.md — backlog dan spesifikasi per layar.
2. 02_TEMUAN_DAN_CAKUPAN.md — bukti, route, batas pengujian.
3. 03_ACCEPTANCE_DAN_RENCANA_5_HARI.md — kriteria selesai dan matriks QA.
4. 04_PROMPT_UNTUK_CLAUDE.md — prompt siap ditempel.

## Batas mandat
Ini brief perbaikan, bukan source repository atau bukti perubahan telah diterapkan. Review dilakukan lewat Chrome pada http://127.0.0.1:5173. Penyebab di kode belum diverifikasi. Claude harus bekerja pada repository yang diberikan pemilik, membaca aturannya, dan mereproduksi temuan sebelum mengedit.

Gunakan fixture fiktif terisolasi. Jangan mereset atau menimpa profil asli. Jangan memublikasikan perubahan tanpa permintaan terpisah.

Tiga mockup PNG sudah disertakan di subfolder visual/. Baca 05_REFERENSI_VISUAL.md untuk pemetaan layar, preview, dan batas penggunaan. Mockup adalah referensi konsep, bukan desain pixel-perfect.

## Prioritas
Integritas angka dan status → layout → bahasa dan sumber → landing/demo. Fitur roadmap di luar scope.

## Referensi visual terlampir
- 05_REFERENSI_VISUAL.md
- visual/01_bulan_ini.png
- visual/02_rencana.png
- visual/03_landing_desktop.png
