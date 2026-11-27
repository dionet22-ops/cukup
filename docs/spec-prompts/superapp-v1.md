# Spec prompt: superapp-v1 (Beranda, Dapur kalender, Tunda link, Belanja Segera, Barangku)

Create spec `superapp-v1` (requirements EARS, design, tasks) and implement it. Source material, read first:
1. docs/feedback/2026-11-27-superapp/design/12_REVISI_DAPUR_TUNDA_BELANJA.md (highest priority after this file)
2. docs/feedback/2026-11-27-superapp/08_EXPERIENCE_PRD_CUKUP.md
3. docs/feedback/2026-11-27-superapp/design/09_PANDUAN_DESAIN_UX.md and 10_FLOWCHART_UX.md
4. docs/feedback/2026-11-27-superapp/06_SUPERAPP_HOME_DAN_ALUR_UX.md and 07_ALUR_UX_PRODUCT_ENGINEERING.md
5. Visual reference: docs/feedback/2026-11-27-superapp/04_superapp_home.png (main visual target). design/cukup-ux-prototype.html is interaction reference only; do not copy its look.
Priority on conflict: this file > 12 > the others. Supersedes docs/spec-prompts/super-app-home.md.

Rules (steering still applies): every money number from the engine (integer rupiah, tested); AI never computes; no bank login, no accounts, no analytics, no deploy; no git commands; npm.cmd/npx.cmd; one command per call; tests via scripts/hooks/engine_guard.py. Never present an estimate as balance or actual savings. Fictional demo data only. Anything not backed by the engine/backend must be labelled ("Contoh", "Segera", "Estimasi belum lengkap"), never shown as a live feature.

## Product framing
Cukup is a family super app: plan meals, manage home needs, think before buying, sell or give away usable items. Dapur is one module. `/` stays the responsive marketing site; `/app` is the PWA (installable, also usable in desktop browsers, desktop = centred ~480px column with proportional spacing). Safe-area insets and standalone display handled.

## Visual direction (from 04_superapp_home.png)
Warm cream background, deep green primary, sage tints, soft peach/yellow accents, rounded cards (20-24px), one consistent stroke icon set, clear type hierarchy (Plus Jakarta Sans), generous spacing. Replace bento full-colour tiles inside /app with this calmer style. Food imagery: support `frontend/public/dishes/<recipe_id>.webp` (original/generated only, never copied); when missing, show a warm illustrated placeholder (tinted circle + icon) — do not block on images.

## Tasks in priority order

### 1. Beranda (`/app`)
- Header: logo + household name (demo: "Keluarga Demo") + Profil shortcut.
- Short greeting by time of day (inject clock in tests) + "Apa yang ingin kamu atur hari ini?"
- One compact hero card with one action (e.g. "Buka Dapur"), "Contoh fiktif" tag in demo. No carousel, no weather/location.
- Grid 4x2: Dapur, Belanja (badge "Segera"), Stok Rumah, Barangku, Jual & Berbagi, Uang, Tagihan, Tunda. Module registry (id, label i18n, icon, route, status available|soon). Modules without implementation in this spec (Stok Rumah, Tagihan) are "Segera": tapping opens a short honest explainer sheet, never a 404.
- "Menu hari ini": today's planned meals from the active plan with per-cook estimate (engine) and "Lihat bahan" link.
- Card inviting to sell/give away usable items -> Jual & Berbagi.
- Bottom nav (white, safe-area): Beranda, Daftar (needs list), Uang, Profil (= /app/pengaturan, local profile only).
- Error in one module never hides the other shortcuts.

### 2. Dapur (`/app/dapur`; old Bulan ini content moves inside Dapur as a secondary section/tab "Harga bulan ini")
Opens directly on:
- Kitchen budget for the active period. If no budget: "Atur anggaran dapur" card that does not block viewing menus.
- Three separate numbers, never mixed: Anggaran (input), Estimasi rencana (engine plan total), Pengeluaran aktual (user-recorded purchases; "Belum ada catatan" if none). "Sisa anggaran" = anggaran − pengeluaran aktual only. Weekly plan is not multiplied by 4.
- Week calendar (7 day chips, selected day visually marked and aria-selected/aria-current), previous/next week.
- Per meal slot (pagi/siang/malam as configured): dish name, portions, estimate per cook (engine), actions "Lihat bahan" and "Ganti menu".
- Edit as a draft: change dish per slot, adjust portions, copy last week; show impact (engine recompute) before "Simpan jadwal". Draft never changes the active needs list until confirmed. Incomplete prices -> "Estimasi belum lengkap", never zero.
- Engine work needed: plan with user-specified slots and per-slot portions (extend planner input or add an endpoint that costs a user schedule: list of {date, meal, recipe_id, portions}) returning per-slot cost, total and missing prices; property tests (total = sum of slot costs; portion scaling; determinism). Regenerate the demo bundle for the demo schedule.

### 3. Detail menu (`/app/hidangan/:id`, extend existing)
Photo (or placeholder), portions control, estimated total, ingredient list with quantity, unit, per-ingredient cost when available, price source and update time. "Sudah punya" toggle per ingredient (device-only).
After "Simpan jadwal": aggregate ingredients into the needs list (engine shopping aggregation, unit-consistent). Before subtracting home stock, ask explicit confirmation; never silently subtract.

### 4. Daftar kebutuhan (`/app/daftar`)
Active manual needs list from the saved schedule (reuse the shopping list engine with family quantities), grouped, checkable while shopping manually. Clearly not a store cart. Existing /app/minggu shop view may become this or link to it.

### 5. Tunda / Keinginan (`/app/tunda`)
Form: nama barang, perkiraan harga, link produk (opsional; Shopee, Tokopedia or any shop). Save works with empty link. Validate http/https only with inline error that keeps the input. Detail shows the link and opens the shop site in a new tab (rel="noopener noreferrer"). No metadata or price fetching. Flow: simpan -> masa pikir (7 days) -> evaluasi -> Tetap rencanakan / Tunda lagi / Tidak jadi. "Tidak jadi" is not counted as actual savings. Hours-of-work only when income is set; otherwise "belum tersedia".

### 6. Belanja (`/app/belanja`) — closed
Icon badge "Segera"; route shows a short explainer (future catalogue like grocery apps, no partnership claimed) + button "Buka daftar kebutuhan". No products, prices, promos, cart or checkout anywhere; direct URLs to any old cart/checkout paths must land on this closed page.

### 7. Barangku / Jual & Berbagi (`/app/barangku`, `/app/jual`) — device-only prototype
Flow: pilih barang (from Barangku list, device storage) -> Jual or Gratis -> kondisi + foto (local file input, stored as object URL/IndexedDB only on device) -> pratinjau -> "Terbitkan" -> status Dipesan -> Diserahkan (status changes are manual by the user). Every screen shows "Simulasi di perangkat ini — belum terlihat oleh orang lain" because there is no backend marketplace. Listing price is never shown as money received or in Uang.

## States and quality
Empty, loading, error, offline and "estimasi belum lengkap" states for every new screen. a11y: touch targets >= 44px, labels, contrast, keyboard. Responsive checks at 360x800, 390x844, 768x1024, 1440x900 with no horizontal overflow. Update Playwright: landing -> Try the demo family -> Beranda -> Dapur (budget + calendar visible) -> pick another day -> Lihat bahan -> Ganti menu draft -> Simpan jadwal -> Daftar shows aggregated items; Belanja route is closed; Tunda save without link and with invalid link. Keep the existing smoke behaviour (accept tempe swap) working via Dapur.

## Final report (append to docs/HACKATHON_LOG.md and summarise)
Changes, files changed, test results (backend, vitest, lint, build, build:demo, e2e status), and a precise list of what still needs backend/API (marketplace backend for Jual & Berbagi, stock/Stok Rumah engine, Tagihan, store catalogue/partner APIs, actual-spend sync).
