> Revisi terbaru: [12_REVISI_DAPUR_TUNDA_BELANJA.md](12_REVISI_DAPUR_TUNDA_BELANJA.md). Bagian di bawah merupakan versi sebelumnya; gunakan flow terbaru untuk Dapur, Tunda, dan Belanja.

# Flowchart UX Cukup
27 November 2026 — rancangan pengalaman, bukan arsitektur produksi yang sudah diterapkan.

## A. Peta utama
Website dan PWA mengarah ke Beranda yang sama. Tidak ada onboarding global wajib.
```mermaid
flowchart TD
    A["Website atau PWA"] --> H["Beranda"]
    H --> D["Dapur"]
    H --> B["Belanja Hemat"]
    H --> J["Barangku / Jual & Berbagi"]
    H --> T["Tunda"]
    D --> P["Rencana makan"]
    P --> L["Daftar kebutuhan"]
    B --> L
    L --> S["Stok Rumah"]
    S --> L
    J --> X["Penyerahan barang"]
    T --> B
    T --> J
    P --> U["Uang: biaya rencana"]
    X --> K{"Penjualan dikonfirmasi?"}
    K -->|"Ya, uang diterima"| U
    K -->|"Gratis / belum diterima"| N["Status barang saja"]
```

## B. Dapur: manfaat, keputusan, pelaksanaan
```mermaid
flowchart TD
    A["Buka Dapur"] --> B{"Profil menu tersedia?"}
    B -->|"Belum"| C["Keluarga, menu, acuan harga"]
    B -->|"Sudah"| D["Biaya per makan keluarga"]
    C --> D
    D --> E{"Ingin membuat rencana?"}
    E -->|"Nanti"| F["Simpan pilihan / kembali"]
    E -->|"Ya"| G["Jadwal dan frekuensi dikonfirmasi"]
    G --> H["Anggaran opsional + draft rencana"]
    H --> I{"Ada usulan valid?"}
    I -->|"Tidak"| J["Pertahankan rencana"]
    I -->|"Ya"| K["Preview perubahan dan dampak"]
    K --> L{"Pengguna menerima?"}
    L -->|"Tidak"| J
    L -->|"Ya"| M["Validasi versi dan simpan keputusan"]
    M --> N{"Berhasil?"}
    N -->|"Tidak"| K
    N -->|"Ya"| O["Rencana aktif dan belanja diperbarui"]
    J --> O
    O --> P["Daftar belanja"]
    O --> Q["Batalkan melalui engine"]
    Q --> H
```
Catatan: keluar dari preview tidak berarti menerima. Perubahan harga setelah preview memerlukan preview baru. Pengurangan biaya rencana bukan penghematan aktual.

## C. Belanja: kebutuhan sebelum promo
```mermaid
flowchart TD
    A["Tambah kebutuhan / stok hampir habis"] --> B["Produk biasa dan alternatif"]
    B --> C{"Data pembanding lengkap?"}
    C -->|"Belum"| D["Tampilkan keterbatasan"]
    C -->|"Ya"| E["Bandingkan fungsi, satuan, preferensi"]
    D --> F["Pilih / pertahankan produk"]
    E --> F
    F --> G["Masuk daftar"]
    G --> H{"Integrasi toko tersedia?"}
    H -->|"Belum"| I["Daftar tetap dapat dipakai"]
    H -->|"Ya"| J["Harga, syarat, ongkir, pembaruan"]
    J --> K{"Lanjut ke toko?"}
    K -->|"Tidak"| I
    K -->|"Ya"| L["Checkout di mitra"]
    L --> M["Catat hasil jika terkonfirmasi"]
```
Jika biaya checkout belum lengkap, jangan tampilkan klaim paling murah. Membuka toko tidak sama dengan membeli. Prototype tidak terhubung API toko.

## D. Jual dan berbagi: publikasi yang disadari
```mermaid
flowchart TD
    A["Pilih barang / buat item"] --> B{"Tujuan?"}
    B -->|"Simpan"| C["Barangku pribadi"]
    B -->|"Jual"| D["Harga ditentukan pengguna"]
    B -->|"Gratis"| E["Tanpa harga"]
    D --> F["Foto, kondisi, ukuran, area umum"]
    E --> F
    F --> G["Pratinjau informasi publik"]
    G --> H{"Setuju menerbitkan?"}
    H -->|"Tidak"| I["Edit / simpan draft"]
    I --> G
    H -->|"Ya"| J["Identitas komunitas bila diperlukan"]
    J --> K["Listing tersedia"]
    K --> L["Reservasi satu penerima"]
    L --> M{"Barang diserahkan?"}
    M -->|"Batal"| K
    M -->|"Ya"| N["Konfirmasi penyerahan"]
    N --> O{"Jual atau gratis?"}
    O -->|"Gratis"| P["Selesai: barang diteruskan"]
    O -->|"Jual"| Q["Konfirmasi uang diterima sebelum dicatat"]
```
Tidak ada alamat lengkap pada listing publik; harga listing tidak otomatis menjadi pendapatan. Prototype menyimulasikan publikasi dan reservasi secara lokal.

## E. Tunda: keputusan tanpa tekanan
```mermaid
flowchart TD
    A["Nama barang dan harga"] --> B["Simpan ke Tunda"]
    B --> C{"Ingin melihat pilihan lain?"}
    C -->|"Ya"| D["Barang di rumah / bekas / gratis"]
    D --> B
    C -->|"Nanti"| E["Masa pikir"]
    E --> F{"Masih ingin?"}
    F -->|"Ya"| G["Tetap rencanakan"]
    F -->|"Belum yakin"| H["Tunda lagi"]
    H --> E
    F -->|"Tidak"| I["Tidak jadi"]
    G --> J["Belanja bila pengguna memilih"]
```
Tidak jadi membeli bukan bukti penghematan aktual. Pengingat hanya jika fitur tersedia dan pengguna opt-in.

## Membaca paket desain
- cukup-ux-prototype.html: dapat dibuka offline; seluruh interaksi simulasi lokal.
- flowchart-overview.svg / .png: peta ringkas empat keputusan utama.
- flowchart-overview.html: gambar dapat diperbesar dan dicetak dari browser.
- Dokumen ini: alur detail beserta pengecualian, dalam Mermaid yang dapat diedit Claude.

