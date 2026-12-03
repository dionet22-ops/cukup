# Design: Money first (Batch C)

- Data: add fields in `data/seed/recipes.json` and `data/seed/commodities.json`; load them in
  `db/seed.py`. Mapping: telur_balado → telur_ayam_ras "{main} Balado"; ayam_goreng_bumbu_kuning →
  daging_ayam_ras "{main} Goreng Bumbu Kuning"; sambal_goreng_ayam → daging_ayam_ras
  "Sambal Goreng {main}"; semur_daging → the beef id the recipe really uses (daging_sapi_1 or _2)
  "Semur {main}"; tempe_orek → tempe "{main} Orek". Labels: daging_ayam_ras Ayam/Chicken, tempe
  Tempe/Tempeh, telur_ayam_ras Telur/Egg, daging_sapi_1 and daging_sapi_2 Daging/Beef. Only label
  commodities that exist.
- Engine: `display_name(recipe, swaps, lang) -> str` in the engine package; pure. API models gain
  optional `display_name_id` / `display_name_en` on dish/slot/swap/needs responses.
- Frontend: types + zod schemas accept the new fields (optional, fallback to name); one helper
  `dishName(item, lang)`; Beranda reorganised into `MoneyHero`, `CekKesehatan`, `HematDariDapur`
  using existing hooks (Dompet breathing room, envelope, swaps, schedule estimate, Tunda list).
- Bundle: rerun the script; bundle tests updated.
