# Cukup — Experience PRD
## Pengalaman yang ingin dirasakan keluarga
Versi 1.0 | 27 November 2026 | Rancangan produk untuk dibahas, diprototipekan, dan diuji.

Dokumen ini menjadi acuan terbaru untuk positioning, susunan fitur, nuansa interaksi, dan pengalaman super app. Dokumen 07 tetap menjadi pelengkap alur/state engineering; temuan integritas angka pada dokumen 02 tetap berlaku. Tidak semua fitur di sini sudah dibangun. Nama, navbar, urutan fitur dan target pengujian masih usulan.

## 1. Janji pengalaman
**Penuhi kebutuhan keluarga. Maksimalkan yang sudah ada.**

Sesudah memakai Cukup, pengguna diharapkan berpikir:
- “Aku tahu apa yang perlu dilakukan berikutnya.”
- “Aku bisa memilih yang cocok, tanpa harus selalu membeli yang paling murah.”
- “Data yang sudah kuisi tidak perlu diulang.”
- “Barang yang sudah tidak kupakai bisa berguna lagi.”
- “Kalau tidak ada yang perlu dilakukan, aku boleh menutup aplikasinya.”

Cukup adalah pendamping keputusan rumah tangga: merencanakan, memilih, membeli, memakai, merawat, dan meneruskan barang. Dapur adalah salah satu jalur masuk. Keberhasilan diukur dari kebutuhan yang terbantu, bukan banyaknya layar dibuka atau transaksi yang didorong.

## 2. Pengguna dan konteks
Persona kerja fiktif: orang tua yang mengatur belanja keluarga, waktunya terbatas, sering membuka HP sambil melakukan pekerjaan rumah atau berbelanja. Tidak selalu tahu seluruh pengeluaran dan tidak ingin mengisi inventaris lengkap.

Kebutuhan utama:
1. Mengurangi pekerjaan mengingat, membandingkan, dan menyalin daftar.
2. Membuat pilihan sesuai anggaran sekaligus preferensi keluarga.
3. Mengetahui apa yang sudah tersedia sebelum membeli.
4. Meneruskan barang yang masih layak tanpa proses panjang.

Tidak semua keluarga memasak setiap hari, ingin mengganti merek, atau nyaman menjual barang. Jalur produk harus tetap berguna untuk kebutuhan parsial tersebut.

## 3. Karakter pengalaman
| Karakter | Wujud di produk | Contoh bahasa |
|---|---|---|
| Tenang | Satu tindakan utama, tidak ada banjir promo/countdown | “Ada pilihan lain untuk kebutuhan ini.” |
| Ringan | Setup sesuai fitur, input opsional diberi penjelasan | “Isi sekarang atau nanti.” |
| Menghargai pilihan | Menolak atau mempertahankan produk sama mudahnya | “Tetap pakai pilihanmu.” |
| Jelas | Nominal, periode, sumber, syarat dan asumsi dapat diperiksa | “Harga terakhir diperbarui…” |
| Berguna | Satu tindakan mengurangi pekerjaan berikutnya | “Sudah masuk daftar belanja.” |
| Hangat | Bahasa sehari-hari tanpa menggurui | “Masih ingin barang ini?” |

Hindari: “Kamu boros”, “Wajib ganti”, “Rugi kalau tidak beli”, rasa bersalah karena tidak membuka app, atau notifikasi dengan urgensi rekaan. Jangan memakai skor keluarga “baik/buruk” berdasarkan pengeluaran.

## 4. Struktur super app dan rumah utama
### Modul
| Modul | Peran bagi pengguna | Hubungan utama |
|---|---|---|
| Dapur | Mengatur menu dan biaya masakan | Belanja, Stok Rumah, Uang |
| Belanja Hemat | Memilih alternatif dan tempat membeli | Dapur, Stok Rumah, Tunda |
| Stok Rumah | Mengingat kebutuhan rutin yang masih ada | Belanja, Dapur |
| Barangku | Mencatat barang tahan lama secara ringan | Jual & Berbagi, Tunda |
| Jual & Berbagi | Menjual/memberikan barang layak pakai | Barangku, Tunda, Uang |
| Uang | Memahami anggaran dan pos yang dicatat | Rencana, Belanja, Tagihan |
| Tagihan | Mengelola kewajiban/pengeluaran berulang | Uang; langganan/energi/kartu bertahap |
| Tunda | Memberi jeda sebelum keputusan membeli | Barangku, Belanja, Jual & Berbagi |

Harga bahan Pasar masuk area Belanja Hemat dan tetap dapat diakses dari Dapur. Stok Rumah untuk kebutuhan habis pakai; Barangku untuk barang tahan lama. Keduanya tidak perlu terlihat sebagai dua formulir administrasi besar.

### Komposisi Beranda
1. Identitas keluarga/sapaan generik, tanpa mengasumsikan lokasi atau data pribadi.
2. Satu kartu konteks: mulai kebutuhan, lanjutkan draft, belanja minggu ini, atau lihat perubahan harga.
3. Grid pintasan fitur stabil. Pada visi lengkap: delapan modul di atas. Pada rilis bertahap: aktifkan yang benar-benar tersedia; roadmap sekunder berlabel, bukan deretan pintasan palsu.
4. Maksimal beberapa saran yang benar-benar relevan, dengan alasan kemunculannya.
5. Navigasi bawah usulan untuk visi luas: **Beranda · Daftar · Uang · Profil**. “Daftar” membuka belanja/tugas rencana yang memang disimpan, bukan inventaris semua modul. Ini menggantikan usulan tab Rencana khusus makanan ketika implementasi super app siap.

Header tidak memerlukan saldo pembayaran, cuaca, atau notifikasi dekoratif. Pencarian global baru diperlukan jika katalog/fitur sudah cukup besar; jangan menambah field kosong yang belum punya hasil berguna.

### Status Beranda
- Baru: “Mulai dari kebutuhanmu”, grid, Coba contoh.
- Ada draft: “Lanjutkan daftar belanjamu.”
- Ada rencana aktif: “Daftar minggu ini sudah siap.”
- Harga berubah: “Ada perubahan pada kebutuhan yang kamu simpan.”
- Tidak ada tindakan: tetap tenang; tidak menciptakan tugas atau promo agar pengguna bertahan.
- Demo: label fiktif persisten dan jalan keluar jelas.
- Marketplace membutuhkan tindak lanjut: kartu reservasi/penyerahan yang relevan, tanpa membocorkan alamat publik.

## 5. Cerita pengalaman A — Minggu pagi, menyiapkan kebutuhan keluarga
### A1. Masuk tanpa pekerjaan administrasi
Pengguna membuka home dan mengetuk Dapur. Ia tidak diwajibkan mengisi gaji, cicilan, atau meng-install PWA.
Cukup meminta keluarga, menu pilihan, dan cakupan harga yang dibutuhkan. Input yang sudah ada dipakai kembali.

Perasaan awal: “Aku cuma ingin tahu biaya masakan.”
Perasaan sasaran: “Ternyata aku bisa mulai tanpa mengatur semuanya.”

### A2. Memahami biaya
Tampilkan biaya per makan keluarga. Total bulanan hanya muncul sesudah frekuensi/jadwal diketahui atau asumsi draft dikonfirmasi.
Penjelasan singkat menjawab perubahan terbesar, dengan rincian opsional.
CTA: Atur rencana makan.
Jika ingin berhenti di sini, informasi tetap berguna.

### A3. Memilih perubahan
Setelah jadwal dan anggaran ada, pengguna melihat satu usulan yang relevan.
Contoh: mengganti bahan pada beberapa jadwal, dengan lingkup dan dampak biaya dari engine.
Pilihan: Lihat perubahan / Tetap pakai menu ini.
Tidak ada klaim rasa/nutrisi identik atau tekanan untuk selalu memilih termurah.

### A4. Tindakan menjadi hasil
Terima -> rencana dan daftar belanja diperbarui dalam satu state konsisten.
Konfirmasi: “Perubahan diterapkan. Daftar belanja ikut diperbarui.”
CTA: Buka daftar belanja. Sekunder: Batalkan.
Pengguna merasa pekerjaan berkurang, bukan sekadar mendapat analisis.

### A5. Cek yang sudah ada
Jika fitur stok tersedia, tanya ringan: “Ada bahan yang masih tersedia?”
Pengguna dapat melewati. Stok yang belum dikonfirmasi tidak boleh diam-diam mengurangi jumlah belanja.
Kuantitas dan satuan harus konsisten.
Perasaan akhir: “Aku siap belanja.”

## 6. Cerita pengalaman B — Pelicin pakaian hampir habis
### B1. Catat kebutuhan, bukan isi katalog
Dari Daftar atau Stok Rumah, pengguna menambah pelicin pakaian.
Barang rutin tidak harus dihitung hingga mililiter setiap hari. Boleh pakai status Masih ada / Hampir habis / Habis, dengan sumber manual atau asumsi yang terlihat.
Estimasi pemakaian tidak boleh disajikan sebagai stok pasti.

### B2. Bandingkan alternatif yang cocok
Contoh Kispray dan Trika adalah ilustrasi jenis perbandingan, bukan klaim bahwa merek/varian tertentu selalu lebih murah atau setara.
Tampilkan kemasan/varian, fungsi, harga per satuan, harga total, dan preferensi pengguna.
Jika biaya per pemakaian belum bisa dibandingkan, jangan mengarangnya.
Pertahankan pilihan pengguna sebagai pilihan yang sah.

Copy:
“Bandingkan pilihan untuk kebutuhan yang sama.”
“Lebih rendah per satuan” hanya bila perhitungan mendukung.
“Pilih ini” / “Tetap pakai produk biasa”.

### B3. Promo yang melayani daftar
Promo ditampilkan karena barang sudah ada dalam daftar atau pengguna memang mencarinya.
Sertakan minimum belanja, syarat, wilayah layanan secara umum, stok, masa berlaku, biaya yang diketahui dan waktu pembaruan.
Jangan menyebut total checkout termurah jika ongkir/biaya/syarat belum lengkap.
Tidak mendorong tambahan barang tak dibutuhkan demi memenuhi diskon.

### B4. Serahkan ke mitra secara jelas
Tahap awal: tombol “Lihat di toko” atau nama toko setelah integrasi nyata tersedia.
Jelaskan bahwa harga akhir/checkout dikonfirmasi di mitra. Pembukaan tautan tidak berarti transaksi berhasil.
Jika API/kerja sama belum tersedia, gunakan prototype berlabel atau sembunyikan fitur; jangan tampilkan seolah live.
Pengguna merasa lebih yakin pada pilihannya, bukan sedang ditarik ke iklan.

## 7. Cerita pengalaman C — Sepatu anak sudah kekecilan
### C1. Barangku tidak menuntut inventaris seluruh rumah
Pengguna bisa langsung mengambil foto dan membuat item/listing. Tidak wajib mencatat semua barang lebih dahulu.
Jika item sudah ada, informasi dapat dipakai ulang.

### C2. Pilih tujuan
Pertanyaan: “Mau diapakan?”
- Jual.
- Bagikan gratis.
- Simpan dulu.
Tidak ada rekomendasi nilai jual rekaan. Harga dapat diisi sendiri; estimasi hanya bila sumber/metode memadai.

### C3. Form pendek dan jujur
Foto, nama/kategori, ukuran, kondisi, kelengkapan/cacat, harga atau Gratis, area umum dan cara penyerahan.
Jangan meminta nama anak atau memublikasikan alamat lengkap.
Tampilkan pratinjau persis informasi yang akan terlihat.
CTA: Terbitkan. Identitas komunitas diminta saat perlu menerbitkan/menghubungi, bukan untuk semua fitur rumah tangga.

### C4. Reservasi dan penyerahan
Status: Draft -> Tersedia -> Dipesan -> Diserahkan -> Selesai.
Pembatalan dapat mengembalikan ke Tersedia; jangan ada dua reservasi aktif untuk satu barang.
Menyepakati pengambilan dan konfirmasi penyerahan harus jelas. Jika tidak ada chat internal, jangan membuat tombol yang mengesankan chat sudah ada.
Sediakan blokir/laporkan dan penanganan listing bermasalah sebagai kebutuhan operasional modul.

### C5. Penutupan yang bermakna
Gratis: “Barang sudah diserahkan. Terima kasih sudah meneruskan manfaatnya.”
Jual: “Barang sudah diserahkan. Catat uang yang diterima?” hanya setelah pengguna mengonfirmasi.
Tidak menganggap harga listing sebagai pendapatan, atau donasi sebagai penghematan rupiah.
Perasaan akhir: lega karena rumah lebih lapang dan barang kembali berguna.

## 8. Cerita pengalaman D — Ingin membeli mainan baru
Pengguna menyimpan nama dan harga di Tunda; basis pendapatan tidak wajib.
Cukup menawarkan, bukan memaksa:
- Cek barang serupa yang dicatat di rumah.
- Cari barang bekas.
- Cari yang dibagikan gratis.
- Bandingkan barang baru.
- Simpan dulu.

Sesudah masa tunda: “Masih ingin barang ini?”
Pilihan setara: Tetap rencanakan / Tunda lagi / Tidak jadi.
Tidak mengklaim uang berhasil dihemat hanya karena wishlist dibatalkan.
Perasaan sasaran: “Aku diberi ruang memilih, bukan dilarang membeli.”

## 9. Cerita pengalaman E — Mengecek keadaan keluarga
Uang merangkum pos yang memang dicatat, dengan basis periode jelas. Pengguna tidak perlu mendapatkan label merah besar hanya karena datanya belum lengkap.
Bedakan:
- Potensi hemat dari usulan.
- Pengurangan biaya rencana yang sudah diterapkan.
- Selisih belanja aktual yang punya pembanding valid.
- Uang hasil penjualan yang dikonfirmasi.
- Barang yang sudah dibagikan.
Jangan menjumlahkan kelimanya menjadi “total hemat”.

Jika belum ada pemasukan: “Tambahkan pemasukan jika ingin melihat sisa setelah pos yang dicatat.”
Jika tidak ingin mengisi, modul tetap menampilkan informasi yang tersedia.

## 10. Detail visual dan interaksi
- Dasar putih/off-white, hijau tenang untuk tindakan, warna status secukupnya.
- Grid ikon mudah dipindai; label bahasa sehari-hari, area sentuh jelas.
- Satu CTA dominan per konteks, keputusan sekunder tetap mudah ditemukan.
- Konfirmasi singkat, dekat dengan tindakan; tidak perlu confetti untuk menghemat atau membagikan barang.
- Animasi pendek membantu menunjukkan state berubah, bukan menghalangi pekerjaan.
- Pertahankan posisi scroll, pilihan filter dan draft saat pengguna kembali.
- Form dapat dilanjutkan, error di field yang relevan, tidak menghapus semua input.
- Empty state menjelaskan satu langkah berikut, tanpa ilustrasi besar yang mendorong tombol ke bawah.
- Pada koneksi lemah, tampilkan data terakhir dan batasnya. Loading satu modul tidak mengunci home.
- Tidak ada rekomendasi yang menyaru sebagai notifikasi sistem atau tombol navigasi.
- Foto barang dan preferensi sensitif tidak dikirim ke layanan AI tanpa desain persetujuan yang jelas.

## 11. Blueprint pengalaman
| Momen | Pikiran pengguna | Yang harus dilakukan sistem | Bukti manfaat |
|---|---|---|---|
| Pertama masuk | “Bisa bantu apa?” | Grid dan satu ajakan, tanpa setup global | Menemukan fitur tanpa bantuan |
| Melihat hasil | “Ini berlaku buat keluargaku?” | Tampilkan porsi, periode, cakupan, sumber | Pengguna mampu menjelaskan basis angka |
| Memilih alternatif | “Apa konsekuensinya?” | Preview dan lingkup perubahan | Keputusan sadar, termasuk penolakan |
| Menyetujui | “Masih harus mengubah daftar?” | Sinkronkan state dan sediakan pembatalan | Tidak mengisi ulang |
| Membandingkan toko | “Benar lebih hemat?” | Total/biaya diketahui dan syarat transparan | Tidak tertipu harga headline |
| Menjual/memberi | “Ribet tidak?” | Form pendek, pratinjau, reservasi/penyerahan | Barang benar-benar berpindah |
| Kembali | “Kemarin sampai mana?” | Lanjutkan state, jangan onboarding ulang | Tugas dilanjutkan tanpa mencari |
| Tidak perlu apa-apa | “Bisa tutup?” | Tidak menciptakan urgensi | Pengguna tetap percaya |

## 12. Kriteria penerimaan pengalaman
X01. Home dapat dijelajahi tanpa pendapatan, login bank, instalasi, atau GPS.
X02. Data pribadi hanya diminta saat fitur membutuhkan, dengan tujuan jelas.
X03. Data yang sama tidak harus diisi ulang lintas fitur.
X04. Pengguna dapat mempertahankan menu/merek dan tetap menyelesaikan alur.
X05. Preview dan hasil diterapkan dibedakan; aksi gagal tidak menampilkan sukses.
X06. Harga, promo, jumlah stok dan personalisasi tidak disajikan lebih pasti daripada sumbernya.
X07. Pengguna dapat mengetahui apa yang publik sebelum listing diterbitkan.
X08. Harga listing bukan otomatis pendapatan; pembukaan mitra bukan otomatis pembelian.
X09. Draft/navigasi kembali dapat dipulihkan sesuai penyimpanan yang tersedia.
X10. Home tidak didominasi fitur Segera; status modul mengikuti kemampuan sebenarnya.
X11. Penjelasan AI opsional; tidak boleh menentukan angka uang atau menghalangi hasil engine.
X12. Pada akhir tugas, ada hasil yang dapat dipakai atau alasan jelas mengapa belum tersedia.

## 13. Rencana validasi, bukan klaim hasil
Gunakan prototype dengan keluarga fiktif dan kandidat pengguna. Berikan tugas tanpa menjelaskan tombol:
1. Pilih menu, pahami basis biaya, buat rencana sambil menolak satu usulan.
2. Bandingkan dua varian produk, temukan syarat promo dan kembali tanpa membeli.
3. Buat draft sepatu gratis dan jelaskan siapa yang dapat melihat informasi.
4. Lanjutkan draft setelah kembali ke home.
5. Simpan barang Tunda tanpa mengisi pendapatan.

Amati keberhasilan tugas, titik ragu, pengisian ulang, salah paham angka/status, dan usaha yang dirasakan. Tanyakan:
“Apa yang menurutmu baru saja berubah?”
“Apa yang masih membuatmu ragu?”
“Apakah ada bagian yang terasa memaksa?”
“Apa yang membuatmu ingin membuka Cukup lagi?”

Jangan menetapkan conversion pembelian sebagai satu-satunya metrik. Melanjutkan kebutuhan, keputusan yang dipahami, dan penyerahan barang selesai sama pentingnya. Target kuantitatif baru ditetapkan setelah baseline; belum ada hasil validasi pada dokumen ini.

## 14. Tahapan dan keputusan yang masih terbuka
Tahap dekat: home/shell, integritas Dapur, daftar belanja, perbandingan produk terkurasi, Tunda. Jangan mengklaim data toko live sebelum integrasi.
Berikutnya: Stok Rumah ringan, Barangku, komunitas Jual & Berbagi terbatas dengan identitas dan operasi moderasi.
Lanjutan: API toko resmi, Tagihan lebih dalam, stok/realiasi otomatis bila sumber andal.

Keputusan yang perlu diuji/dipilih:
- Empat vs delapan pintasan aktif pada rilis awal.
- Katalog alternatif produk awal dan metode memastikan perbandingan relevan.
- Komunitas terbatas vs jangkauan luas, cara reservasi/komunikasi/penyerahan.
- Posisi daftar bersama dan model akses anggota keluarga.
- Apakah pengguna lebih memahami istilah Belanja Hemat, Bandingkan, atau Belanja.
- Model pendapatan: afiliasi/fitur premium dapat dibahas, tetapi tidak boleh diam-diam mengubah ranking manfaat bagi pengguna.

Prinsip privasi “data rumah tangga lokal” harus diperinci bila sinkronisasi keluarga atau komunitas diluncurkan. Pisahkan data anggaran pribadi dari listing publik. Ketersediaan API/fitur mitra dan klaim penghematan harus diverifikasi pada tahap implementasi.

## 15. Arahan bagi Claude
Baca dokumen ini sebelum memutuskan navigasi dan copy baru. Gunakan dokumen 07 untuk state, data, dan alur teknis yang masih relevan.
Mockup 04_superapp_home.png menunjukkan gaya simple/grid, bukan menu final terbaru: ikon Pasar/Langganan/Energi/Kartu dan tab Rencana pada mockup perlu disesuaikan dengan IA dokumen ini ketika scope disepakati.
Jangan membangun seluruh roadmap atau migrasi akun hanya dari experience PRD. Implementasikan irisan yang disepakati dan tandai prototype/roadmap dengan jelas.



> **Revisi terbaru 27 November:** baca [12_REVISI_DAPUR_TUNDA_BELANJA.md](design/12_REVISI_DAPUR_TUNDA_BELANJA.md). Dapur memakai anggaran + kalender; link wishlist opsional; Belanja belum dibuka. Arahan terbaru ini mengesampingkan flow katalog aktif sebelumnya.
