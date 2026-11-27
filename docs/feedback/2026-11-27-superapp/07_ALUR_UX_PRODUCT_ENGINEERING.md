> ACUAN PENGALAMAN TERBARU: 08_EXPERIENCE_PRD_CUKUP.md (27 November 2026). Positioning mencakup kebutuhan rumah tangga, alternatif produk, stok/barang, serta jual dan berbagi. Dokumen 08 mengatur nuansa pengalaman dan IA visi luas; dokumen 07 melengkapi state/alur teknis. Semua fitur yang belum tersedia tetap roadmap.

# Alur UX Cukup — spesifikasi product engineering
Tanggal 27 November 2026. Status: rancangan untuk implementasi dan validasi pengguna, bukan perilaku yang sudah tersedia.
Melengkapi dokumen 06. Prinsip: satu home untuk banyak kebutuhan, konfigurasi bertahap, satu sumber angka dan keputusan.

## 1. Navigasi dan peran layar
| Area | Tujuan | Elemen utama |
|---|---|---|
| Website / | Menjelaskan manfaat dan mengantar pengguna | Buka Cukup; Coba keluarga demo |
| Beranda /app | Memilih kebutuhan, melanjutkan pekerjaan | Sapaan, satu kartu kontekstual, grid modul, satu rekomendasi |
| Dapur /app/dapur | Memahami biaya menu keluarga | Biaya per hidangan, delta harga, sumber, pintasan rencana |
| Rencana /app/rencana | Mengatur menu dan menyetujui perubahan | Jadwal, anggaran, preview, keputusan |
| Minggu /app/minggu | Mengeksekusi rencana | Menu dan Belanja, minggu/tanggal |
| Pasar /app/pasar | Memeriksa/mengoreksi harga | Harga satuan, provenance, dampak, input lokal |
| Uang /app/dompet | Memahami sisa setelah pos yang dicatat | Input opsional, rincian cakupan, rencana makan |
| Tunda /app/tunda | Memberi waktu sebelum membeli | Nama barang, harga, masa tunda, keputusan |
| Profil /app/pengaturan | Mengelola household lokal | Keluarga, bahasa, sumber, data; tanpa login wajib |
| Lainnya /app/lainnya | Menemukan fitur tersedia/roadmap | Kategori, status, penjelasan singkat |

Navbar usulan: Beranda, Rencana, Uang, Profil. Tunda/Pasar tetap satu ketukan dari grid Beranda. Rencana adalah rencana makan untuk versi awal; jangan memberi kesan kalender keluarga lengkap. Pertahankan deep links dan tombol kembali yang masuk akal.

## 2. Pengguna pertama kali
### E0 — buka website atau PWA
- Website memberi CTA Buka Cukup dan Coba keluarga demo. Direct /app langsung menampilkan home.
- Tidak meminta instalasi, login, notifikasi, pemasukan, atau lokasi perangkat terlebih dahulu.
- Bila belum ada profil, home menunjukkan sapaan generik, grid modul, dan CTA Mulai dari menu keluarga.
- Opsi Coba contoh tersedia. Semua hasil demo ditandai fiktif; keluar demo tidak menimpa profil asli.
- Jangan menampilkan nominal contoh seolah data pengguna.

### E1 — pilih kebutuhan
Pengguna langsung mengetuk Dapur/Pasar/Uang/Tunda. Tidak ada kuisioner wajib sebelum memilih.
- Dapur memerlukan setup ringan untuk biaya keluarga.
- Pasar boleh dibaca dengan harga nasional berlabel, tanpa profil.
- Tunda memerlukan nama/harga barang; pemasukan tidak wajib.
- Uang meminta data yang dibutuhkan modul itu dan boleh dilewati.

### E2 — setup Dapur bertahap
Gunakan sheet/form pendek dengan progres yang jelas, dapat kembali tanpa kehilangan input:
1. Keluarga: dewasa/anak dengan asumsi porsi yang dijelaskan.
2. Menu: pilih dari daftar, minimal satu; pilihan awal hanya saran, tidak tercentang diam-diam.
3. Cakupan harga: nasional sebagai pilihan eksplisit/default berlabel, ubah provinsi bila tersedia. Tidak memakai GPS.
Gabungkan menjadi satu layar singkat jika jumlah konten memungkinkan; jangan menambah layar demi jumlah langkah.
CTA: Lihat biaya menu.
Belum meminta gaji/cicilan. Anggaran ditanyakan ketika membuat rencana.

### E3 — manfaat pertama yang benar
Tampilkan estimasi per makan keluarga untuk menu terpilih dan perubahan dibanding periode harga sebelumnya, bila data pembanding ada.
Penting: memilih masakan favorit belum membuktikan frekuensi memasak. Jangan mengklaim kenaikan biaya bulanan personal sebelum jadwal/frekuensi diketahui.
Jika frekuensi belum ada: tampilkan biaya per makan dan CTA Atur rencana makan.
Jika data pembanding tidak ada: tampilkan biaya saat ini dengan keterangan, tanpa delta palsu.

## 3. Dari insight ke rencana yang dapat digunakan
### P0 — atur kebiasaan dan anggaran
- Tanya hari/waktu makan yang ingin direncanakan; pengguna bisa memilih pola berulang.
- Tampilkan draft frekuensi/jadwal yang mudah disunting. Asumsi otomatis berlabel dan dikonfirmasi.
- Tanya anggaran masak untuk periode yang sama. Jelaskan mencakup bahan/beras apa saja.
- Jika anggaran dilewati, tampilkan rencana/biaya, tetapi jangan mengklaim cukup atau memberi optimasi target anggaran.
- Menu yang direncanakan tidak otomatis mewakili seluruh makanan/kebutuhan keluarga.

### P1 — ringkasan rencana awal
Tampilkan total rencana, cakupan periode/jumlah makan dari engine, anggaran jika tersedia, dan status.
Draft rencana dapat disimpan tanpa harus menerima usulan.
Jika biaya sesuai anggaran, beri pesan tenang dan CTA Lihat belanja; tidak perlu mendorong penggantian.
Jika melebihi, tampilkan satu usulan relevan terlebih dahulu.

### P2 — preview usulan
Satu kartu: menu/bahan sebelum dan sesudah, jadwal terdampak, selisih biaya dari engine, total setelah, kondisi terhadap anggaran.
Tombol: Terapkan perubahan / Tetap pakai menu ini. Lihat rincian opsional.
Frekuensi/cakupan penggantian harus jelas. Jangan otomatis mengganti semua makan dalam sebulan tanpa menjelaskan.
Usulan menghindari bahan yang dinyatakan tidak disukai/tidak boleh dikonsumsi bila constraint sudah didukung. Jika constraint belum didukung, jangan mengklaim rekomendasi aman untuk alergi.
Tidak menjamin rasa atau nutrisi identik. Pengguna tetap memiliki kendali.

### P3 — commit keputusan
Terima: validasi preview terhadap plan/prices version, commit satu keputusan, persist, lalu perbarui semua ringkasan.
Jika data berubah sejak preview, hitung ulang dan minta pengguna melihat dampak baru; jangan menerapkan angka lama diam-diam.
Tolak: active plan tetap, alternatif hanya jika tersedia.
Batalkan: recompute valid, termasuk keputusan dependen.
Kondisi gagal: tidak ada pesan sukses palsu, penghematan tidak bertambah.
Sukses: Perubahan diterapkan. Rencana dan daftar belanja diperbarui. CTA Lihat daftar belanja + Batalkan.
Jumlah disebut pengurangan biaya rencana, bukan penghematan aktual belanja.

### P4 — belanja
Langsung buka minggu relevan dari periode rencana, bukan selalu Minggu 1.
Daftar mudah dipakai satu tangan: nama, kuantitas keluarga, satuan, estimasi biaya, total.
Centang sudah dibeli tidak otomatis berarti transaksi dengan nilai estimasi telah terjadi.
P1 enhancement: filter Belum dibeli/Semua; sudah punya di rumah hanya jika model stok/subtraksi benar-benar didukung.
Koreksi harga: ketuk bahan -> isi harga beserta satuan -> preview dampak -> simpan -> recompute. Jangan mengganti menu tersetujui secara otomatis karena harga baru.

## 4. Kunjungan berikutnya
Beranda mempertahankan posisi grid. Satu kartu kontekstual mengikuti data aktual:
1. Ada pekerjaan belum selesai: Lanjutkan rencana.
2. Ada rencana aktif: Buka belanja minggu ini.
3. Data harga berubah: Lihat dampak harga terbaru; active plan tidak diam-diam dioptimalkan ulang.
4. Belum ada rencana: Mulai dari menu keluarga.
Pengguna tidak dipaksa onboarding ulang. Sesi demo dan profil sendiri selalu dapat dibedakan.
Tidak ada urgensi palsu, saldo palsu, pop-up berulang, atau klaim personal saat input belum tersedia.

## 5. Jalur modul lain
| Modul | Input minimum | Manfaat pertama | Keterkaitan |
|---|---|---|---|
| Pasar | Tidak ada; sumber nasional jelas | Lihat harga/arah perubahan | Dampak personal hanya setelah menu/frekuensi tersedia |
| Uang | Pos yang ingin dicatat; pemasukan untuk menghitung sisa | Ringkasan pos dan sisa setelah pos yang dicatat | Rencana makan diambil sekali dari engine, tanpa double-count |
| Tunda | Nama dan harga barang | Barang tersimpan sampai tanggal evaluasi | Jam kerja hanya jika basis pemasukan/jam tersedia |
| Langganan | Roadmap | Penjelasan Segera | Kelak pos berulang, belum dijumlahkan sekarang |
| Energi | Roadmap | Penjelasan Segera | Kelak estimasi alat, jangan tampilkan nilai fiktif personal |
| Kartu | Roadmap | Penjelasan Segera | Tidak ada pembayaran atau koneksi bank pada versi ini |

Tunda setelah tujuh hari: Masih ingin barang ini? Pilih Tetap rencanakan / Tunda lagi / Tidak jadi. Tidak jadi tidak otomatis diklaim menghemat uang, karena belum tentu pembelian akan terjadi.
Pengingat/push tidak diminta saat pertama membuka app. Jika fitur pengingat kelak dibuat, tawarkan pada konteks relevan dan minta opt-in.

## 6. State dan kontrak engineering
Entitas minimum konseptual: householdProfile, priceSnapshot/overrides, recipeSelection, schedule, budget, draftPlan, activePlan, proposal, decisionHistory, shoppingChecklist, wishlist.
Sesuaikan dengan repo, tidak harus membuat semua entity/table baru.
- View menampilkan output engine dan provenance, bukan menghitung ulang rupiah.
- Shared profile dipakai seluruh modul.
- Preview diikat ke versi baseline dan harga; keputusan idempotent.
- Checklist bukan catatan transaksi atau stok otomatis.
- Cache menyimpan timestamp/source/version; UI menandai stale/offline.
- AI opsional untuk penjelasan; engine dan navigasi tetap bisa dipakai dengan data tersedia.
- Jangan migrasi/menghapus data lama tanpa jalur aman; pengguna existing langsung mendapat home dan link ke Dapur lama.

## 7. Empty/error/offline
| Kondisi | Perilaku |
|---|---|
| Belum ada menu | Satu CTA Pilih menu, bukan dashboard nol yang tampak nyata |
| Belum ada jadwal | Biaya per hidangan saja; total bulanan belum personal |
| Belum ada anggaran | Rencana tanpa status cukup/kurang |
| Belum ada pemasukan | Pos tetap dapat dilihat; sisa/jam kerja belum dihitung |
| Tidak ada usulan valid | Pertahankan menu; jelaskan belum ada alternatif sesuai batasan |
| Harga lokal tidak valid | Error pada field, nilai sebelumnya tetap |
| AI gagal | Angka dan penjelasan deterministik tetap tampil |
| Offline dengan cache | Gunakan data terakhir dengan label, sesuai kemampuan teruji |
| Offline tanpa cache | Beri batasan dan retry, tanpa angka palsu |
| Commit gagal | Active plan sebelumnya tetap; retry aman |

## 8. Acceptance dan validasi UX
- Pengguna baru dapat mencapai home dan memilih fitur tanpa onboarding global.
- Input yang sama tidak diminta ulang lintas modul; pemasukan tidak menghalangi Dapur/Tunda.
- Total bulanan hanya dihitung berdasarkan frekuensi/jadwal yang diketahui/terkonfirmasi.
- Setiap screen memiliki satu tindakan utama yang jelas; tindakan sekunder tetap dapat ditemukan.
- Pengguna bisa menyelesaikan rencana dengan menolak semua usulan.
- Terima -> belanja konsisten, reload tidak kehilangan keputusan, Batalkan valid.
- Tidak ada asumsi auto-save yang menyamakan draft/preview dengan keputusan.
- Offline/standalone diuji terpisah dari responsive mobile.
- Uji dengan calon pengguna: minta menemukan biaya telur balado, menolak satu usulan, menerima alternatif, membuka belanja, dan mencari kembali barang Tunda. Amati kebingungan tanpa membimbing.
- Ukur waktu menuju manfaat pertama, setup selesai, rencana tersimpan, daftar belanja dibuka kembali, dan salah paham terhadap angka. Ini metrik usulan, bukan hasil yang sudah dicapai.
- Jangan memasang telemetry eksternal tanpa keputusan terpisah; validasi awal dapat dilakukan lewat sesi observasi dan fixture.

## 9. Batas implementasi tahap awal
Wajib: home/nav/catalog, kompatibilitas route/data, perbaikan P0, setup sesuai kebutuhan, rencana-preview-keputusan-belanja.
Tahap berikut: constraint menu lanjutan, inventori rumah, realisasi belanja, pengingat, serta engine Langganan/Energi/Kartu.
Rancangan ini tidak menyatakan semua fitur tersebut sudah tersedia atau sudah disetujui detail implementasinya.

