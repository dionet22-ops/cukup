Halo GPT. Aku butuh kamu berperan sebagai **product designer senior + juri hackathon internasional** untuk mereview aplikasi yang sedang kubangun. Tolong kritis dan jujur, jangan cuma memuji. Jawab dalam Bahasa Indonesia.

Aku lampirkan screenshot asli aplikasinya (website + layar app di HP). Catatan: screenshot HP diambil "full page", jadi tab bar hitam yang aslinya menempel di bawah layar kadang terlihat di tengah gambar. Itu bukan bug desain.

---

## 5W1H aplikasi: **Cukup**

**What (apa)**
Cukup adalah PWA (web app yang bisa di-install di HP, jalan offline) untuk keluarga yang ingin hidup hemat (frugal living) tanpa turun kelas. Tagline: *"Downgrade the bill, not your life."*
Inti produknya: setiap bulan Cukup menghitung ulang biaya masakan yang benar-benar dimasak keluarga, per bahan, pakai harga pasar resmi pemerintah. Lalu menunjukkan apa yang naik, kenapa naik, dan satu perubahan kecil yang membuat bulan itu tetap masuk anggaran.

Micro-app yang sudah jadi:
1. **Dapur – Bulan ini**: "Menu keluargamu naik Rp20.503 dibanding Oktober", penyebab utama (cabai keriting +Rp17.577, bawang merah +Rp17.550), daftar masakan yang naik/turun.
2. **Detail hidangan**: biaya masakan sebelum/sesudah + kontribusi tiap bahan (contoh telur balado Rp13.971 → Rp14.821).
3. **Rencana**: rencana makan sebulan vs amplop "lauk & sayur" Rp1.300.000. Saran tukar dengan tombol Terima/Tolak (tempe menggantikan ayam di ayam goreng bumbu kuning, hemat Rp148.956).
4. **Minggu ini**: menu per hari + daftar belanja mingguan (ikut berubah setelah tukar diterima).
5. **Pasar (Radar)**: bahan yang paling menggeser biaya bulanan keluarga + "Harga di pasarku" (user bisa memasukkan harga di pasarnya sendiri).
6. **Dompet**: sisa uang bebas setelah cicilan dan amplop makan; menampilkan hasil tukar pintar sebagai tambahan ruang napas.
7. **Tunda Dulu**: wishlist 7 hari, harga barang ditampilkan dalam jam kerja (stroller Rp3,5 juta = 30 jam kerja).

Roadmap super app (belum dibangun): Kartu (cek tagihan kartu kredit: biaya kalau bayar minimum), Langganan (subscription yang terlupa), Peta Utang, Energi (listrik per alat), Rak Swap (barang rumah tangga per pemakaian), Lungsuran (preloved barang anak), Siaga (stok darurat secukupnya).

**Who (siapa)**
- Pengguna utama: ibu/ayah di Indonesia yang memasak di rumah untuk keluarga (contoh persona fiktif: keluarga 2 dewasa + 2 anak, belanja makan ±Rp3 juta/bulan), sadar harga, tidak suka aplikasi keuangan yang ribet.
- Penilai sekarang: juri hackathon internasional Kiroween 2026 (AWS Kiro), kategori Frankenstein + bonus Best Startup. Juri melihat video demo ±3 menit dan mencoba app-nya.

**Why (kenapa)**
- Harga pangan naik-turun tiap bulan (cabai, bawang), tapi keluarga tidak tahu efeknya ke menu mereka sendiri.
- Aplikasi keuangan biasa hanya mencatat pengeluaran (melihat ke belakang). Cukup menjelaskan *kenapa* biaya naik dan memberi *satu aksi* ke depan.
- Prinsip kepercayaan: semua angka dihitung oleh engine deterministik (rupiah bulat, diuji ratusan tes). AI hanya boleh menjelaskan, tidak boleh menghitung atau mengarang angka. Setiap harga punya badge sumber: Resmi (Bank Indonesia PIHPS), Perkiraan (portal harga pemda), atau Punyamu.

**Where (di mana)**
- Pasar awal: Indonesia, lalu Asia Tenggara, lalu negara mana pun yang mempublikasikan harga pangan. Mata uang, satuan, dan sumber data adalah data, bukan kode.
- Platform: website (landing) di `/` dan PWA di `/app`. Tanpa app store, tanpa login bank, data disimpan di HP user.

**When (kapan)**
- Dipakai bulanan (cek "bulan ini" saat harga baru keluar) dan mingguan (menu & belanja).
- Deadline hackathon: submit 3 Desember 2026.

**How (bagaimana cara kerjanya)**
1. Onboarding 5 langkah: jumlah anggota keluarga, provinsi, 5 masakan favorit, amplop belanja (ada tombol "Pakai keluarga demo").
2. Engine menghitung ulang setiap baris bahan dari snapshot harga terbaru, diskalakan ke porsi keluarga.
3. Perubahan dipecah per bahan (driver) dalam rupiah.
4. Planner mencari perubahan terkecil (tukar bahan) agar bulan masuk amplop; user memilih Terima/Tolak.
5. Daftar belanja mingguan dan Dompet ikut diperbarui.

Gaya visual saat ini: "bento" terinspirasi kartu-kartu fitur Apple. Latar abu muda (#ECECEF), kartu putih dan kartu berwarna penuh (biru #1E4FD6, koral #C8381F, ungu #5B3FE0, teal #0B6E6E, grafit #22252C), gradien merek oranye ke merah cabai untuk kotak utama, pil hitam ala "Dynamic Island" untuk info penting, tab bar hitam mengambang, font Plus Jakarta Sans, sudut membulat 24 px, ▲/▼ selalu dipakai selain warna (aksesibel).

---

## Yang aku minta darimu

1. **Kesan pertama dalam 10 detik**: sebagai calon pengguna dan sebagai juri, apa yang langsung dipahami, apa yang membingungkan?
2. **Review UX per layar** (pakai screenshot): kejelasan, hierarki informasi, istilah/bahasa (misalnya "amplop", "ruang napas", "tukar pintar"), konsistensi "kamu" vs "Anda", hal yang terlalu teknis (contoh: kode snapshot harga yang terlihat di layar).
3. **Review visual**: warna, kontras, tipografi, kepadatan, konsistensi kartu, apakah gaya bento ini terasa premium dan "award-worthy", dan apa yang membuatnya terlihat murahan atau ramai.
4. **5–10 perbaikan prioritas** yang realistis dikerjakan dalam 5 hari, diurutkan dari dampak terbesar. Untuk tiap perbaikan: masalahnya, solusinya, dan contoh teks/layout baru.
5. **Saran untuk juri**: apa yang perlu ditonjolkan di landing page dan video 3 menit supaya menang (kategori Frankenstein + Best Startup).
6. **Buat mockup visual dalam bentuk gambar PNG** (pakai image generation):
   - a) Layar **Bulan ini** versi yang sudah kamu perbaiki (ukuran layar HP, rasio 9:19.5).
   - b) Layar **Rencana** dengan momen Terima/Tolak tukar yang lebih "wow".
   - c) **Hero landing page** desktop (rasio 16:9) dengan grid bento.
   Gunakan angka asli di atas (jangan mengarang angka baru), bahasa Indonesia untuk layar app dan bahasa Inggris untuk landing page. Jangan memakai logo atau merek perusahaan lain.

Batasan yang harus dihormati: semua angka uang berasal dari engine (jangan sarankan AI menghitung angka), tidak ada login bank, data contoh bersifat fiktif.
