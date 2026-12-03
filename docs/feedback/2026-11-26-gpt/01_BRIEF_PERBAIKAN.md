# Brief perbaikan Cukup

## 1. Sasaran produk
Bantu keluarga memahami perubahan harga pangan terhadap menu, memilih satu perubahan yang cocok, lalu menggunakan rencana dan daftar belanja yang konsisten.
Alur utama: harga → biaya menu → penyebab → usulan → keputusan → rencana/belanja.

Website `/` adalah marketing website responsif. `/app` adalah aplikasi web mobile-first/PWA. App boleh memakai lebar konten terpusat di desktop, tetapi grid dan angka tidak boleh terpotong. Instalasi tidak wajib.

## 2. Batas wajib
- Semua angka uang, delta, total, dan dampak anggaran berasal dari engine deterministik. AI hanya menjelaskan.
- Jangan membuat perhitungan uang baru di komponen UI atau model AI. Bila field belum tersedia, tambahkan melalui engine sesuai arsitektur dan tes.
- Tidak ada login bank; jangan menambahkan pengiriman profil/analytics eksternal tanpa keputusan terpisah.
- Demo fiktif dan terpisah dari profil pengguna.
- Bedakan potensi penghematan, biaya rencana yang berkurang setelah disetujui, dan realisasi belanja. Jangan menyebut semuanya uang yang sudah dihemat.
- Bedakan sumber resmi, perkiraan, dan harga pengguna. Lokasi profil tidak otomatis menjadi lokasi sumber.
- Jangan menjamin rasa/nutrisi identik setelah protein diganti.
- Fitur roadmap di luar scope lima hari.

## 3. Backlog prioritas
| ID | Prioritas | Masalah | Hasil yang diminta |
|---|---|---|---|
| C01 | P0 | Sisa amplop dan sisa rumah tangga tampak memakai nilai sama | Definisi metrik, label, field engine, dan cakupannya konsisten. |
| C02 | P0 | Kuantitas belanja dan biaya tampak berbeda basis porsi | Telusuri satuan, skala keluarga, agregasi, rounding; perbaiki penyebab yang terbukti. |
| C03 | P0 | Usulan, preview, dan hasil diterapkan tidak jelas | State konsisten di Rencana, Minggu, Belanja, Uang; tidak double-count. |
| C04 | P1 | Terima/Tolak minim konteks | Perbandingan sebelum/sesudah dari engine, cakupan usulan, periode, dan kondisi anggaran. |
| C05 | P1 | Desktop terlalu sempit, angka terpotong | Grid mengikuti lebar konten, daftar panjang cukup lebar. |
| C06 | P1 | Beranda punya terlalu banyak fokus | Dampak utama → penyebab → satu CTA → detail. |
| C07 | P1 | Key internal dan bahasa campuran | Display name dan i18n lengkap; konsisten kamu. |
| C08 | P1 | Sumber nasional terlihat seperti harga provinsi | Cakupan sumber aktual, periode, fallback, harga pengguna jelas. |
| C09 | P1 | Nama menu tidak menjelaskan hasil tukar | Nama resep aktif, tanggal, waktu makan; bukan nomor slot. |
| C10 | P1 | Landing dan demo tidak punya satu cerita | Hero/CTA jelas dan satu skenario fiktif yang konsisten. |

Temuan P0 harus direproduksi. Riwayat sesi bisa menjelaskan sebagian gejala. Jangan mengubah engine hanya agar cocok dengan screenshot.

## 4. Definisi angka dan lifecycle
- Anggaran makan keseluruhan: input dengan cakupan eksplisit.
- Anggaran masak: sub-anggaran planner; sebutkan beras jika masuk perhitungan.
- Total rencana aktif: output engine untuk rencana yang berlaku.
- Sisa/kelebihan anggaran masak: output engine terhadap anggaran relevan. Nilai negatif tampil sebagai kekurangan, bukan sisa positif.
- Potensi hemat: simulasi usulan, belum memengaruhi active plan.
- Rencana lebih hemat: pengurangan biaya rencana yang disetujui, bukan transaksi uang.
- Sisa setelah pos yang dicatat: metrik rumah tangga dengan rincian pos. Hindari “uang bebas” bila pengeluaran belum lengkap.

Lifecycle:
1. Usulan: baseline tetap; preview dilabeli.
2. Terima: seluruh tampilan terkait membaca versi active plan yang sama.
3. Tolak: active plan tidak berubah; alternatif hanya jika valid.
4. Batalkan: pulihkan state yang benar; jika keputusan berikutnya bergantung, recompute/validasi melalui engine.
5. Reload/navigasi: keputusan tetap konsisten.
6. Error: tidak ada sukses palsu atau update parsial antarlayar.

Sesudah terima: “Perubahan diterapkan. Rencana dan daftar belanja diperbarui.” + “Batalkan”.

## 5. Spesifikasi per layar

### Website /
Hero dominan di kiri/area baca pertama, bento pendukung di kanan pada desktop. Responsif saat mobile.
Headline: “Downgrade the bill, not your life.”
Subheadline: “See how food prices change your family’s meals. Choose one practical swap and update your shopping list.”
CTA: “Try the demo family”; sekunder “See how it works”.
Empat isi bento: dampak bulanan, penyebab, satu usulan, daftar belanja. Jangan memberi seluruh kartu warna penuh.
Trust: “Calculated by code. Explained by AI.” Klaim offline/privasi harus sesuai verifikasi.
Gunakan “potential monthly savings” sebelum diterima.
CTA demo tidak boleh sekadar membuka profil pribadi tersimpan dengan label demo.
Roadmap menjadi area sekunder.
Landing English menyeluruh, termasuk badges dan display names.
Telur Balado: “Telur Balado — eggs in chili sauce”, bukan “Spicy Scrambled Egg”.

### Onboarding /app/mulai
Pertahankan jalur demo dan lima langkah aktual: provinsi, keluarga, anggaran, menu, pemasukan/cicilan.
Konsisten “kamu”. Tampilkan fallback nasional saat relevan.
Asumsi porsi anak adalah asumsi biaya, bukan panduan nutrisi.
Label anggaran konsisten dengan bahan yang dicakup, termasuk beras.
Pemasukan opsional; saat dilewati, jangan mengarang uang tersisa/jam kerja.
Edit profil tidak boleh diam-diam menghapus keputusan/data lain; komunikasikan recalculation yang diperlukan.

### Bulan ini /app
Urutan: periode → perubahan biaya menu yang sama → penyebab → satu usulan → rincian masakan → pintasan minggu/sumber.
Contoh copy dari fixture brief:
“Biaya menu keluarga naik Rp20.503”
“Untuk menu yang sama seperti bulan lalu.”
“Cabai keriting ▲ Rp17.577 · Bawang merah ▲ Rp17.550”
“Bahan lain ikut mengimbangi kenaikan.”
“Potensi hemat bulan ini Rp148.956 — Lihat perubahan.”
Kalimat pengimbang hanya bila didukung driver engine. Sediakan rincian lengkap untuk rekonsiliasi delta neto.
Kartu 14× adalah sekunder; jangan mengalahkan status anggaran/aksi.

### Detail /app/hidangan/:id
Sebelum/sesudah, delta, periode, basis “per makan keluarga”.
Daftar driver cukup lebar; tanda arah dan nilai tidak bergantung warna.
Jangan meregangkan kartu angka setinggi seluruh daftar bahan.
Harga lokal menunjukkan bahan, satuan, sumber awal, periode; bisa kembali ke harga sumber.
AI gagal/offline tidak menghalangi angka deterministik yang tersedia.

### Rencana /app/rencana
Tampilkan anggaran, biaya aktif, dan kondisi anggaran dari engine.
Bar tidak sekadar penuh 100% saat kelebihan; ada label dan batas yang jelas.
Usulan: bahan lama → baru; nama menu hasil; frekuensi/periode terdampak dari engine; potensi hemat; total setelah usulan.
Badge “Usulan — belum diterapkan”.
CTA “Terima perubahan” / “Tetap pakai ayam” sesuai bahan aktual, tidak hardcode.
Jika satu perubahan belum cukup menutup kekurangan, nyatakan itu.
Ilustrasi opsional, kecil; dampak dan keputusan harus mudah terlihat.

### Minggu/Belanja /app/minggu
Tanggal dan waktu makan, bukan Hari/slot yang ambigu.
Nama hidangan mengikuti bahan aktif; tampilkan penanda perubahan.
Audit seluruh tanggal bulan, bukan hanya empat minggu.
Daftar: bahan, kuantitas keluarga, satuan, biaya, sumber, total jelas.
Bila total belanja berbeda dari menu karena stok/kemasan/pembulatan/cakupan, jelaskan basis aktual dan tes.
Checkbox “sudah dibeli” enhancement sesudah P0 beres.

### Pasar /app/pasar
Pisahkan “Harga per kg” dari “Dampak ke biaya menu bulan ini”.
Profil Banten dan fallback nasional ditampilkan sebagai fakta berbeda.
Harga lokal punya validasi satuan, persistence, provenance, reset, dan recalculation konsisten.

### Uang /app/dompet
Samakan judul dengan navigasi “Uang”, atau pilih satu istilah konsisten.
Pisahkan metrik anggaran masak dan rumah tangga; rincikan pos yang dicakup.
Ringkas perubahan per hidangan; detail expandable, bukan puluhan “Ganti slot”.
Usulan tidak menambah sisa uang aktif; perubahan diterapkan tidak dihitung dua kali.

### Tunda /app/tunda
Empty state menjelaskan manfaat; contoh fiktif tidak otomatis jadi barang milik pengguna.
Jam kerja membutuhkan basis pemasukan/jam kerja jelas; missing input diberi state belum tersedia.
Tampilkan tanggal akhir tunggu dan uji reload/timezone/tujuh hari.

### Pengaturan /app/pengaturan
Gunakan ikon gear; ikon matahari terlihat seperti kontrol tema.
Sumber dan bahasa konsisten.
Hapus data menjelaskan cakupan dan memerlukan konfirmasi; jangan diuji pada profil asli.

## 6. Arahan visual
Pertahankan identitas Cukup dan Plus Jakarta Sans/typography aktual.
Dasar abu/putih, hijau tindakan, koral kenaikan/peringatan, maksimal satu aksen tambahan.
Website desktop: hero + bento dengan hierarki, bukan seluruh kartu setara.
App HP: satu kolom naratif. Desktop boleh modular jika lebar konten memadai.
Angka panjang/English/zoom tidak boleh terpotong.
Pil hitam hanya status singkat, bukan paragraf panjang.
Ukur kontras; keyboard focus dan accessible names jelas.
Bottom nav punya safe area dan padding; posisi floating bar dalam full-page screenshot bukan otomatis bug.

## 7. Fixture dan demo
Referensi brief: kenaikan Rp20.503; cabai Rp17.577; bawang Rp17.550; telur balado Rp13.971 → Rp14.821; anggaran Rp1.300.000; potensi ayam ke tempe Rp148.956.
Jangan hardcode angka tersebut ke produksi. Reproduksi fixture melalui engine; jika input terbaru menghasilkan nilai lain, dokumentasikan dan gunakan satu fixture valid konsisten.
Narasi video: masalah → keluarga demo → driver → terima usulan → menu/belanja mengikuti → sumber dan batas AI → bukti penggunaan Kiro yang tersedia.
Jangan mengklaim traction, hasil pengguna, atau kepatuhan rubrik lomba yang belum diverifikasi.
