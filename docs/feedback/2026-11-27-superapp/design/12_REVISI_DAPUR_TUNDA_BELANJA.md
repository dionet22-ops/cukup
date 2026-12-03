# Revisi UX — 27 November 2026

Arahan terbaru Dion. Dokumen ini mengesampingkan arahan sebelumnya yang membuka katalog/perbandingan toko sebagai fitur aktif. Prototype adalah simulasi, bukan perubahan aplikasi produksi.

## 1. Barang yang diinginkan / Tunda

Nama barang dan perkiraan harga tetap dapat diisi manual. Tambahkan **Link produk (opsional)** untuk Shopee, Tokopedia, atau toko lain. Tidak ada kewajiban link atau akun toko. Tautan tidak otomatis berarti harga terverifikasi.

Alur: isi barang → opsional tempel link → simpan → evaluasi setelah masa pikir → tetap rencanakan / tunda lagi / batal. Link asli tersedia di detail dan membuka situs toko; proses beli tidak dilakukan di Cukup.

Terima http/https saja; tolak link tidak valid dengan pesan inline tanpa menghapus input. Tidak mengambil metadata atau harga secara otomatis pada tahap ini. Jika kelak ada preview produk, kegagalan preview tidak boleh menghalangi simpan manual.

## 2. Dapur: anggaran dahulu, lalu kalender menu

Kesan awal: **“Aku tahu anggaran masakku, hari ini masak apa, biayanya berapa, dan bahan yang perlu disiapkan.”**

Urutan layar:
1. Anggaran dapur periode aktif; contoh Rp1.300.000/bulan. Pengguna baru tanpa anggaran melihat “Atur anggaran dapur” dengan opsi lanjut melihat menu. Jangan memblokir halaman dengan onboarding.
2. Kalender minggu, hari terpilih, dan pilihan minggu sebelumnya/berikutnya di produk final.
3. Kartu menu menurut waktu makan; nama, porsi, estimasi per masak, dan akses bahan.
4. Detail menu: bahan, takaran, satuan, estimasi biaya tiap bahan, total, sumber harga, waktu pembaruan. Sesuaikan porsi sebelum menambahkan ke jadwal.
5. Simpan jadwal; agregasikan bahan ke daftar kebutuhan; cek stok secara eksplisit sebelum mengurangi kebutuhan.

Produk final mendukung pilih/ganti menu tiap slot, menyalin jadwal minggu sebelumnya, dan melihat dampak perubahan sebelum menyimpan. Draft tidak mengubah daftar aktif sebelum konfirmasi. Jika biaya belum lengkap, tampilkan “Estimasi belum lengkap”, bukan nol.

Anggaran, biaya rencana, dan belanja aktual merupakan tiga angka berbeda. Sisa anggaran = anggaran dikurangi belanja aktual yang dicatat; jangan dikurangi estimasi lalu disebut saldo aktual. Rencana mingguan tidak otomatis dikali empat menjadi pengeluaran bulanan. Tampilkan porsi dan jumlah kejadian memasak.

Prototype menampilkan kalender 23–29 November, pemilihan hari, dua menu contoh berulang, estimasi menu dan nama bahan; belum menghitung takaran, jumlah mingguan, atau mengedit slot. Harga adalah ilustrasi, bukan penawaran toko. Ini batas demonstrasi, bukan pengurangan kebutuhan produk final.

## 3. Belanja belum dibuka

Belanja adalah modul perdagangan masa depan dengan pola katalog seperti referensi HappyFresh/Astro: kategori, pencarian, kartu produk, promo, detail, keranjang, lalu checkout. Ini arahan pengalaman, bukan klaim kemitraan.

**Rilis sekarang:** ikon Belanja berlabel Segera; halaman penjelasan singkat dan CTA “Buka daftar kebutuhan”. Tidak tampil produk palsu, harga seolah live, tombol beli, keranjang, ataupun checkout aktif. Rute langsung dan aksi lama juga harus tertutup.

**Daftar kebutuhan tetap aktif:** berasal dari menu dan stok rumah, dapat ditandai saat belanja manual. Ini bukan keranjang toko.

**Syarat membuka fase berikut:** API/kemitraan tersedia, cakupan area diketahui, harga/stok serta waktu pembaruan terlihat, syarat promo/ongkir/minimum belanja jelas, penanganan perubahan harga dan kegagalan tersedia. Detail arsitektur checkout ditentukan setelah kemampuan mitra terkonfirmasi.

## Flow terbaru

```mermaid
flowchart TD
 A[Beranda] --> B{Kebutuhan hari ini}
 B --> C[Dapur: anggaran dan kalender]
 C --> D[Pilih hari dan menu]
 D --> E[Estimasi biaya dan bahan]
 E --> F{Simpan jadwal?}
 F -->|Ya| G[Daftar kebutuhan]
 F -->|Belum| C
 B --> H[Tunda: nama dan harga]
 H --> I{Punya link produk?}
 I -->|Ya| J[Tempel link opsional]
 I -->|Tidak| K[Simpan keinginan]
 J --> K
 K --> L[Evaluasi setelah masa pikir]
 B --> M[Belanja: Segera]
 M --> G
```

## Acceptance criteria

- Dapur dapat dibuka tanpa setup; anggaran/prompt anggaran dan kalender menjadi konten utama.
- Hari terpilih ditandai visual dan terbaca pembaca layar; detail menu memuat biaya dan bahan.
- Dalam implementasi final, pergantian menu mengubah bahan dan biaya berdasarkan engine setelah konfirmasi, bukan angka hardcoded.
- Wishlist dapat disimpan dengan link kosong; URL valid dapat dibuka; URL tidak aman ditolak.
- Belanja selalu Segera, termasuk akses rute langsung; daftar manual tetap berfungsi.
- Mode web dan PWA menggunakan sumber data/fitur sama; tata letak responsif, safe area dan navigasi kembali diuji di perangkat.
