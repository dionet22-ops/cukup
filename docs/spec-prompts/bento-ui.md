# Spec prompt: bento-ui (website + PWA redesign)

Create a new spec `bento-ui` (requirements, design, tasks) that restyles the existing frontend and adds the screens below. Follow all steering rules: no money arithmetic in UI (all numbers come from engine endpoints or the demo bundle), npm.cmd/npx.cmd only, one command per call, run tests via the guard script.

## Routing
- `/` = marketing landing page (English). `/app/*` = the PWA (Bahasa Indonesia, EN toggle kept). One Vite app, one build. PWA manifest `start_url` = `/app`.

## Design tokens (Tailwind v4 @theme)
- Font: Plus Jakarta Sans (400-800), self-hosted woff2 (offline). Headings letter-spacing -0.04em.
- Page background `#ECECEF`. White tile `#FFFFFF`. Ink `#0B0C10`, secondary text `#3A3F4B`/`#4A4F5C`.
- Tile colors (white text, contrast >= 4.5:1): blue `#1E4FD6`, coral `#C8381F`, purple `#5B3FE0`, teal `#0B6E6E`, graphite `#22252C`.
- Brand gradient (hero/brand tiles only): `linear-gradient(140deg,#FF7A45 0%,#E8442A 45%,#9B1F3A 100%)` plus a diagonal white sheen; colored tiles get a subtle gloss `linear-gradient(135deg,rgba(255,255,255,.22),transparent 55%)`.
- Semantic: up/cost `#8F2A12` on light, `#FFB4A3` on dark; down/saving `#0F5F86`; saving highlight `#7CF0B0` on dark; badges Official `#E8F1FF/#0B3D91`, Reference `#FFF1D6/#6B4300`, Yours `#D6F7E5/#0E5A34`.
- Radius: tiles 24-26px, pills 999px. Gap between tiles 8-10px. Touch targets >= 44px.
- Components: `BentoGrid`, `Tile` (white | colored | brand), `Island` (black pill HUD `#0A0A0C`, white text, shadow, optional leading dot), `TabBar` (floating black pill, active tab white), `Badge` (source).
- Up/down always shown with ▲/▼ and sign, never color alone. Percent shown rounded to whole percent in UI (formatter from bps, no float math); exact bps in detail views.

## Landing (`/`)
1. Header: wordmark "cukup." + nav + "Open the app".
2. Bento grid (4 cols desktop, 2 cols < 760px): Why it went up (dish drivers), Monthly re-price island, Market Radar island, brand tile "cukup. / Downgrade the bill, not your life.", One-tap swaps, Tunda Dulu "30 h", Dompet island, PWA install tile, "Every price has a source" badges. Values from demo bundle.
3. "Why families keep Cukup" 6 points: Save without downgrading; Real prices, not guesses; No bank login, no ads; Answers in 10 seconds; Money you can see as time; Numbers you can audit.
4. "One app for living on enough": micro-app grid, black = live in demo (Dapur, Pasar, Dompet, Tunda Dulu), white = coming next (Kartu, Langganan, Peta Utang, Energi, Rak Swap, Lungsuran, Siaga).
5. How it works (4 steps), CTA "Try the demo family", footer with data sources and "Demo household is fictional".

## App screens (`/app`)
- **Bulan ini**: top Island "▲ Rp<total_impact> vs Oktober" (`/market/movers` total_impact); brand tile "Naik Rp<total_impact>" + top 2 movers by impact; purple tile with Island for the planner's first change (human text: "Tempe goreng gantikan ayam goreng", savings) linking to Rencana; two small tiles "14×" (this week's cooks, link Minggu) and "▲ x%" most-increased dish (link Detail); teal envelope tile (budget, over_by/remaining from engine).
- **Rencana**: total + bar + envelope marker; suggestion card with **Terima / Tolak**; accepted state shows plan total after change and "Batalkan"; declined shows alternatives text. Accept/decline is a client choice; totals still come from the engine (baseline_total vs total).
- **Minggu ini** (new): segmented Menu | Belanja for week 1-4. Menu = plan slots grouped by day (slots_per_day). Belanja = `/plan/shopping-list` for that week with source badges and total.
- **Detail hidangan**: price before/after, ▲ Rp + %, driver bars, source badges, template explanation, swap link, "Harga di pasarku beda?" link.
- **Pasar (Radar)**: movers grouped "Menambah biaya" / "Mengurangi biaya", each row has an "Ubah harga" button.
- **Harga di pasarku** (new bottom sheet): official price + badge, numeric input Rp/kg (integer parse, rejects non-digits), Save stores override on device and re-queries engine with `user_overrides`; badge becomes "Punyamu"; reset to official.
- **Dompet**: rename "Ruang napas" to "Sisa uang bebas"; hero = savings from Dapur this month; breakdown list.
- **Tunda Dulu**: unchanged behavior, bento style.
- TabBar: Dapur, Pasar, Uang (Dompet), Tunda.

## Engine fix required (do first, with tests)
- Shopping list must apply the planner's accepted swaps: after ayam->tempe in ayam_goreng_bumbu_kuning, weekly lists contain tempe (scaled by ratio_permille) and no ayam for those slots. Add a property: shopping total for a week == sum of that week's slot costs + staples (within per-line rounding rules documented in design). Regenerate the demo bundle afterwards.

## Out of scope for this spec
- Kartu (credit card bill check) engine + screen: separate spec `kartu`, only if time remains after this spec is done.

## Acceptance
- Lint, build, build:demo, Vitest and backend suite green; Playwright smoke: landing -> Open the app -> Bulan ini -> Rencana Terima -> Minggu Belanja shows tempe.
