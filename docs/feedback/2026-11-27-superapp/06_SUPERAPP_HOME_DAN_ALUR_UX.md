> ACUAN PENGALAMAN TERBARU: 08_EXPERIENCE_PRD_CUKUP.md (27 November 2026). Positioning mencakup kebutuhan rumah tangga, alternatif produk, stok/barang, serta jual dan berbagi. Dokumen 08 mengatur nuansa pengalaman dan IA visi luas; dokumen 07 melengkapi state/alur teknis. Semua fitur yang belum tersedia tetap roadmap.

# Arah terbaru: super app Cukup dengan beranda sederhana
Tanggal: 27 November 2026.

## Status dan prioritas dokumen
Pemilik menegaskan Cukup ingin menjadi super app dengan tampilan sederhana seperti referensi grid layanan yang diberikan. Dokumen ini menggantikan arahan lama bahwa /app langsung membuka Bulan ini dan app hanya memiliki empat tab modul.
Referensi utama beranda: visual/04_superapp_home.png. Tiga PNG sebelumnya tetap berguna untuk detail Dapur/Rencana dan website, tetapi navigasi app pada gambar lama sudah tidak berlaku.
Usulan navbar, urutan fitur, dan onboarding di sini adalah rancangan untuk dibahas, bukan hasil validasi pengguna.
Temuan angka C01-C03 dan batas engine/AI tetap berlaku.

## 1. Struktur produk
- / tetap website marketing responsif desktop/mobile, dengan positioning super app keluarga.
- /app menjadi Beranda super app yang berisi pintasan modul.
- Dapur menjadi salah satu modul, bukan keseluruhan identitas app.
- Pertahankan PWA, profil lokal, tanpa login bank; jangan menambahkan akun/login wajib hanya karena label Profil.
- Shell dan kontrak modul dapat diperluas. Jangan membuat semua engine roadmap sekaligus sebagai syarat perubahan home.

## 2. Komposisi Beranda
1. Header Cukup + nama profil keluarga lokal atau sapaan generik + pintasan Profil.
2. Sapaan pendek; tidak perlu lokasi presisi/cuaca atau notifikasi dekoratif.
3. Satu banner dangkal dengan satu tindakan, bukan carousel otomatis. Pada awal: Buka Dapur/coba demo; sesudah ada data, dapat menjadi tindakan relevan dari engine.
4. Grid 4 kolom x 2 baris: Dapur, Pasar, Uang, Tunda / Langganan, Energi, Kartu, Lainnya.
5. Satu ringkasan relevan dan satu usulan untuk keluarga; tidak semua metrik ditampilkan.
6. Pintasan Rencana & belanja minggu ini.
7. Bottom navigation usulan: Beranda, Rencana, Uang, Profil.

Ikon konsisten, label pendek, latar putih, aksen hijau/sage, area sentuh jelas. Jangan membuat seluruh layar menjadi bento warna-warni atau meniru fitur pembayaran/saldo rekening dari contoh.

## 3. Status modul dan perluasan
| Modul | Kondisi saat review | Perlakuan awal |
|---|---|---|
| Dapur | Ada | Pintasan aktif ke Bulan ini/detail/rencana/menu/belanja |
| Pasar | Ada | Aktif, terhubung ke harga dan menu |
| Uang | Ada | Aktif, metrik tetap harus diperbaiki |
| Tunda | Ada | Aktif, wishlist tujuh hari |
| Langganan | Roadmap | Segera, bukan alur transaksi palsu |
| Energi | Roadmap | Segera |
| Kartu | Roadmap | Segera |
| Lainnya | Shell baru | Katalog semua fitur, dengan pemisahan Tersedia/Segera |

Katalog juga memuat Peta Utang, Rak Swap, Lungsuran, Siaga sebagai roadmap. Status harus mengikuti repository aktual, bukan asumsi review lama.
Tombol Segera membuka penjelasan singkat yang jujur atau tidak interaktif dengan semantik jelas; tidak navigasi ke 404.
Arsitektur super app dimulai sekarang melalui home/katalog/shared profile. Implementasi engine modul baru menjadi milestone terpisah yang perlu spesifikasi.

## 4. Routing usulan dan kompatibilitas
| Fungsi | Route usulan |
|---|---|
| Website | / |
| Beranda super app | /app |
| Dapur/Bulan ini | /app/dapur |
| Detail hidangan | Pertahankan /app/hidangan/:id |
| Rencana | Pertahankan /app/rencana |
| Minggu/belanja | Pertahankan /app/minggu |
| Pasar | Pertahankan /app/pasar |
| Uang | Pertahankan /app/dompet |
| Tunda | Pertahankan /app/tunda |
| Profil/pengaturan lokal | Gunakan route existing /app/pengaturan; label navigasi Profil |
| Katalog | /app/lainnya |

Claude harus memeriksa router sebelum memilih implementasi. Link kembali dari detail harus menuju Dapur yang baru; link brand dan tab Beranda menuju /app. Deep links existing tetap berfungsi. Tidak perlu mengganti seluruh route menjadi nested hierarchy baru.
PWA start_url diverifikasi agar membuka home yang benar tanpa menghapus profil/state.

## 5. Shared state
Satu household profile, satu state rencana aktif, satu provenance harga yang jelas. Modul tidak boleh punya salinan perhitungan yang saling berbeda.
Beranda hanya merangkum output engine/modul. Error satu modul tidak boleh menutup semua pintasan.
Module registry sesuai pola repo bisa berisi id, displayName/i18n, icon, route, status, capability. Tidak perlu microfrontends atau infrastruktur baru demi grid ikon.

## 6. Pengalaman awal yang diusulkan untuk dibahas
- Boleh masuk home/coba keluarga demo tanpa mengisi lima langkah lebih dahulu.
- Konfigurasi bertahap sesuai fitur: Dapur memerlukan keluarga, menu, dan cakupan harga; anggaran ditanyakan saat dibutuhkan untuk rencana.
- Pilihan nasional digunakan sebagai default yang jelas bila provinsi belum dipilih; jangan menebak lokasi.
- Input pendapatan/cicilan/jam kerja hanya diminta saat membuka fitur yang membutuhkan, dan tetap opsional.
- Demo terisolasi dari profil asli, selalu berlabel fiktif, dengan jalur beralih ke data sendiri.
- Pengguna boleh mempertahankan menu, menolak usulan, atau memilih cakupan perubahan yang didukung engine. Jangan membuat menerima penggantian sebagai satu-satunya jalan.
- Setelah menerima: status rencana dan belanja diperbarui, ada pembatalan, lalu CTA Lihat daftar belanja.
- Penghematan aktual tidak diklaim tanpa catatan realisasi belanja.

## 7. Acceptance tambahan
- S01: /app menampilkan home, bukan langsung dashboard Dapur.
- S02: Semua shortcut aktif mempunyai tujuan benar; Segera jujur, tanpa route buntu.
- S03: Grid modul cepat terlihat pada viewport 390 x 844; banner maksimal sekitar 140-160 CSS px dalam implementasi normal, bukan mengikuti tinggi PNG.
- S04: Navbar konsisten di app, tidak muncul di website marketing. Deep module punya navigasi kembali yang jelas.
- S05: Lainnya memisahkan fitur tersedia dan roadmap.
- S06: Semua angka ringkasan sama dengan modul sumber; preview tidak bocor ke active state.
- S07: Home dapat dibuka tanpa input pendapatan; profil lama, keputusan, dan harga lokal tidak hilang akibat perubahan routing.
- S08: PWA standalone, reload, offline/stale diuji; shell tidak tergantung keberhasilan AI.
- S09: Mockup generatif tidak menjadi screenshot statis dalam produk; logo, ikon, padding dan rasio disesuaikan.
- S10: Halaman onboarding lama tetap kompatibel sampai progressive onboarding benar-benar diterapkan dan diuji.

## 8. Dampak pada rencana kerja
Hari 1: reproduksi P0 + petakan routing/state + kontrak shell/modul.
Hari 2: selesaikan integritas angka/lifecycle dan kerangka home/routing.
Hari 3: grid, katalog, navbar, layout detail; jaga profil existing.
Hari 4: sumber/i18n, empty states, CTA demo, landing dengan positioning super app.
Hari 5: QA engine, desktop/mobile/PWA, navigasi seluruh shortcut, rekaman demo.
Jika cakupan terlalu besar, utamakan P0 dan home/katalog; jangan mengaku modul roadmap sudah berfungsi.

## 9. Catatan mockup
04_superapp_home.png menunjukkan contoh fiktif dengan nominal dari brief lama. Jangan hardcode.
Ikon/brand hasil generatif hanyalah arah. Gunakan satu identitas Cukup konsisten.
Banner dan ilustrasi dapat diperkecil agar akses modul lebih cepat. Tidak perlu meniru saldo pembayaran, lokasi, cuaca, atau layanan eksternal dari screenshot referensi.

