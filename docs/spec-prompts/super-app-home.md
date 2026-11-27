# Spec prompt: super-app-home (Beranda)

Create spec `super-app-home` (requirements EARS, design, tasks) and implement it. Follow steering (engine owns all money math, npm.cmd/npx.cmd, one command per call, tests via scripts/hooks/engine_guard.py, no git commands). Reference: Dion's three super-app screenshots (warm off-white background, one colored hero card, 4-column grid of soft-colored icon tiles with labels, a "today" checklist card, recommendation cards, white bottom nav with 5 items). Design mock: Claude canvas artboard "App · Beranda (super app)".

## New route `/app` = Beranda (home); current Bulan ini moves to `/app/dapur`
1. Header: Cukup logo, household name (demo shows "Keluarga Demo · Contoh fiktif"), notification bell (opens an empty-state sheet "Belum ada notifikasi"; no push permission).
2. Hero card (green gradient, the only strong color block): greeting by time of day ("Selamat pagi/siang/sore/malam, <nama>"), "Menu keluargamu bulan ini" + engine `total_impact` as "naik/turun Rp…", and a 3-cell strip: cooking envelope status (Kurang/Sisa from budget impact), potential savings of the first suggestion (or "Tidak ada usulan"), price snapshot date. Tap -> /app/dapur. All numbers from engine/demo bundle; compact format like "91rb" only via a formatter from integer rupiah (no float math).
3. App grid (4 columns, 56px rounded-18 icon tiles with soft tint background + stroke icon, label under): Dapur, Pasar, Belanja (-> /app/minggu shop tab), Uang, Tunda Dulu, Kartu (SEGERA), Langganan (SEGERA), Lainnya (opens a sheet listing all micro-apps incl. roadmap: Peta Utang, Energi, Rak Swap, Lungsuran, Siaga, each "Segera"). "Segera" tiles are not navigable, have aria-disabled and a small badge.
4. "Hari ini" card: up to 3 items from data — today's planned meal(s) from the active plan (date + meal time + active dish name), "Belanja mingguan · N bahan" on the shopping day of the week, and Tunda items whose 7 days end today. Checkboxes are device-only state per date (`cukup.today.<YYYY-MM-DD>`), counter "x/y selesai". Empty state if nothing.
5. "Untukmu": horizontal cards (max 3): the pending suggestion (if not yet accepted; after accept show "Perubahan diterapkan" card with link to Rencana — this also fixes the missing route back to Rencana), the top price mover by impact, and "Atur harga pasarmu" if no overrides.
6. Bottom nav (white, fixed, safe-area padding, 5 items): Beranda, Dapur, Belanja, Uang, Lainnya. Active item = green pill. Replace the floating black tab bar app-wide.

## Visual
Keep polish-v2 tokens (warm off-white, white cards, green action, coral for increases). Icon tile tints: green, coral, amber, teal, violet, neutral for "Segera". No illustrations or photos required; optional small food illustration only if original/generated. Touch targets >= 44px, contrast checked, no horizontal overflow at 360/390/768/1440 (desktop: centered 480px column).

## Tests
Unit tests for greeting by hour (inject clock), compact rupiah formatter (integer only), Today item selection, Segera tiles not navigable; update Playwright smoke: landing -> Try the demo family -> Beranda -> Dapur tile -> Lihat perubahan -> Terima -> Beranda shows "Perubahan diterapkan" card -> Belanja tile shows tempe. Update viewport spec routes. Regenerate the demo bundle only if new engine calls are needed. Append to docs/HACKATHON_LOG.md.

Out of scope: real notifications, Kartu/Langganan implementations, accounts.
