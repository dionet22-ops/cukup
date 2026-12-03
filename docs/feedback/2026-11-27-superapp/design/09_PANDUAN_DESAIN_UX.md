> Revisi terbaru: [12_REVISI_DAPUR_TUNDA_BELANJA.md](12_REVISI_DAPUR_TUNDA_BELANJA.md). Bagian di bawah merupakan versi sebelumnya; gunakan flow terbaru untuk Dapur, Tunda, dan Belanja.

# Desain UX Cukup — paket prototype
27 November 2026.

Buka design/cukup-ux-prototype.html di browser. Mulai dari Beranda dan ketuk fitur.
Prototype ini adalah desain interaktif dengan data contoh, bukan pengganti app lokal produksi.

## Jalur yang dapat dicoba
1. Dapur -> keluarga contoh -> biaya per makan -> jadwal contoh -> rencana -> usulan -> terapkan atau tetap pakai ayam -> belanja -> batalkan melalui rencana.
2. Belanja Hemat -> produk biasa/alternatif -> daftar -> kondisi integrasi toko belum tersedia.
3. Stok Rumah -> tambah pelicin pakaian ke daftar. Aksi berulang tidak menambah duplikat.
4. Barangku -> gratis atau jual -> form -> pratinjau -> simulasi terbitkan -> reservasi -> batal atau serahkan.
5. Tunda -> isi nama/harga contoh -> simpan -> pratinjau setelah 7 hari -> tetap rencanakan/tunda lagi/tidak jadi.
6. Uang -> membedakan pengurangan biaya rencana dari saldo/hasil aktual.
7. Tagihan -> empty state tahap lanjutan. Profil -> penjelasan data dan batas prototype.

## Cakupan
- Delapan modul pada home menggambarkan visi UX, bukan klaim semua modul telah dirilis.
- Browser session menyimpan state hanya selama halaman terbuka. Reload memulai kembali.
- Tidak ada API, checkout, transaksi, akun komunitas, penerima sungguhan, atau publikasi listing.
- Form hanya untuk data fiktif. Tidak ada upload foto, GPS, notifikasi atau pengiriman data.
- Setup dan rencana menggunakan fixture tetap dari brief. Angka tidak dihitung ulang oleh prototype.
- Perbandingan produk sengaja tidak berisi harga merek rekaan. Harga dan syarat mitra perlu data sah saat implementasi.
- Halaman Jadwal memberi konteks fixture; kalender editable dan total before/after engine belum diimplementasikan pada prototype.
- Tampilan mobile responsif; nav berada dalam frame desain. Perilaku standalone/PWA belum diuji lewat prototype ini.
- File SVG/PNG adalah diagram presisi, bukan hasil image generation.

## Panduan implementasi
Gunakan prototype untuk urutan layar, CTA, status, bahasa, dan komposisi.
Gunakan dokumen 07/08 untuk kontrak data, state dan kebutuhan produk final.
Jangan menyalin fixture atau state simulator sebagai engine produksi.
Pertahankan logo/ikon Cukup yang konsisten. Ikon dalam file mandiri memiliki fallback simbol agar tetap berfungsi offline.

## Kriteria review desain
- Menolak usulan tetap menghasilkan rencana yang dapat dipakai.
- Produk yang dipilih muncul pada Daftar.
- Penggantian bahan terlihat pada rencana dan belanja.
- Form listing memvalidasi informasi dasar dan menampilkan preview yang sama dengan input.
- Reservasi bisa dibatalkan; penyerahan baru dikonfirmasi setelah reservasi dalam simulasi.
- Daftar/budget/listing tidak menyatakan hasil aktual tanpa bukti.
- Pilihan Tunda tidak membuat klaim penghematan.

## Flowchart
10_FLOWCHART_UX.md berisi lima diagram Mermaid: arsitektur UX utama, Dapur, Belanja, Jual & Berbagi, Tunda.
flowchart-overview.svg dan flowchart-overview.png menampilkan ringkasan empat jalur dengan keputusan Ya/Tidak.

