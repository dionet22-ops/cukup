# Static demo: remaining "Perlu koneksi untuk data ini" cases (2026-12-02)

Found by the orchestrator by clicking through the static demo build (no backend). Opening screens never shows the message; these three user actions do:

1. **Dapur: "Pilih menu" on an empty slot** (for example Pagi on Sen 2 Nov). The demo bundle only has single-slot *swaps of filled slots*, not *filling an empty slot*. This is the first button a new user sees in Dapur.
   Fix: extend `single_slot_variants()` in `scripts/make_demo_bundle.py` so every empty slot of the demo week x every dish the picker offers (portions 1) is also precomputed (draft impact, `/schedule/cost`, `/schedule/needs`), same key format, Engine output only. Regenerate with the script. Report the new file count and largest file (must stay under 2 MB). Update `test_demo_bundle.py` counts and the sample-vs-Engine test. Add a frontend demo-mode test: fill an empty slot, draft impact shows, Simpan jadwal works.

2. **Tunda: adding a wish** shows the message for hours of work (free-form price, cannot be precomputed).
3. **Dapur: "Catat belanja"** with a typed amount shows the message (free-form amount).
   Fix for 2 and 3 (demo mode only; personal mode with no connection keeps the existing offline message): replace the alarm-style offline box with a calm, honest inline note, no error styling, no retry button:
   - Tunda id: "Mode demo: jam kerja untuk barang baru dihitung mesin Cukup saat aplikasi terhubung ke server. Barangnya tetap tersimpan." en: "Demo mode: hours of work for a new item are calculated by the Cukup engine when the app is connected. The item is still saved."
   - Catat belanja id: "Mode demo: catatan tersimpan di perangkat ini. Sisa anggaran dihitung mesin Cukup saat aplikasi terhubung ke server." en: "Demo mode: the record is saved on this device. The remaining budget is calculated by the Cukup engine when the app is connected."
   Never compute rupiah or hours in the UI. Add tests for both notes and keep the personal-mode offline tests unchanged.

4. Also check: are there other demo actions that show the offline box (two unsaved changes is known and stays)? If you find more, list them in the log; do not fix beyond 1-3 without asking.
