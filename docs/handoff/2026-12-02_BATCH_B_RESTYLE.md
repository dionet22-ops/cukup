# Batch B — Restyle the other pages to the Buku Resep look, 2026-12-02

Run only after Batch A is verified. Design reference: `docs/design/2026-12-02/` BerandaV2, JadwalV2, HargaTukarV2, DaftarV2, UangV2, TundaV2, BarangkuV2, JualV2 (`.dc.html`, inline styles are the spec). Same rules as Batch A (Engine-only money, id/en copy, banned words, 44 px targets, no git/deletions/servers/Playwright runs, built-in search tools). Add the tasks to `.kiro/specs/buku-resep/tasks.md` as a new group.

Visual system (match the design files): page #F4F3F1, cards white with 20–24 px radius and a soft shadow, brand green #166534 / deep #14532D, sage #E6F1EA, peach #FDE3CF, note #FDF0D8, dark card #22252C, Plus Jakarta Sans, one compact demo bar, white bottom nav. Put shared pieces in components (Card, Tabs, StatCard, SectionTitle) instead of copying classes.

Per page:
1. Beranda: hero card = today's first meal with its dish photo, name and Engine cost, "Buka Dapur"; colored module tiles; "Segera hadir" row with dashed tiles; Menu hari ini rows with photo thumbnails; Jual & Berbagi teaser.
2. Dapur · Jadwal: one card holding the three numbers + remaining; week navigator + day chips with dots; slot cards with dish photo, Engine cost, portions stepper, "Lihat resep", "Ganti menu"; empty slot = dashed card with "Pilih dari Buku Resep" (opens the Resep tab in pick mode for that slot); Catat belanja card.
3. Dapur · Harga & tukar: big ▲ total with per-ingredient bars, swap card with dish photo and Terima / Tetap, dark "Perkiraan sebulan (menu favorit)" card with budget bar, per-dish change rows with thumbnails.
4. Daftar: green total card (count of lines, count ticked), rounding note, groups with color dots, checkbox rows. "Ubah jadwal" link.
5. Uang: remaining card with a proportion bar (segment widths from the Engine integers as ratios, presentation only), envelope shortfall card linking to the swap, empty states as cards.
6. Tunda: status counters, cards per status (waiting with progress, ready with the three choices), dark add form.
7. Barangku and Jual & Berbagi: item cards with Tawarkan; listing preview with "bukan uang yang diterima" and the Terbit → Dipesan → Diserahkan strip.

Tests: update snapshots/queries broken by markup changes without loosening assertions; keep the viewport and touch-target e2e specs valid (do not run Playwright). Vitest + lint once each, redirected and read. HACKATHON_LOG entry, stop and summarise.
