# CATATAN PENGEMBANGAN — IKAN NGAMBEK

Catatan utama pengembangan. Diperbarui setiap menyelesaikan bagian penting.

## Current Phase

**Phase 1 — Core Gameplay, revisi hub-and-spoke.** Struktur dunia baru sudah ada di kode dan lolos tes/build. Verifikasi di browser sungguhan **belum dilakukan** (lihat *Testing Results*).

## Completed

Sistem memancing (dipertahankan dari Phase 1 awal):
- Melempar: power meter, zona lemparan sempurna, pendaratan dengan splash.
- Menunggu gigitan (waktu per lokasi, dipengaruhi umpan & kualitas lemparan; kemungkinan tidak ada gigitan).
- Gigitan: jendela TARIK 1,6 detik. Reeling: tegangan, zona aman, progres, bursts, senar putus, ikan kabur.
- Aturan connection-failure dan degradasi lure dipertahankan; tanpa disconnect exploit.
- Tangkapan: penentuan spesies (berbobot rarity + umpan), berat, nilai; kartu hasil tangkapan.
- Rarity Common–Mythical. Inventory/Tas (kapasitas 20, urutan, jual satu/banyak). Fishdex. Stamina. Umpan. Joran (ketahanan).
- Ekonomi: koin awal 100, batas jual 60 Coins/hari (reset WIB), ledger, penemuan pertama, bonus rekor.
- Pengaturan (suara, hapus progres dengan konfirmasi), login lokal sederhana, penyimpanan lokal dengan validasi, audio manager placeholder.

Revisi hub-and-spoke (sesi ini):
- `src/game/config/locations.ts`: enam lokasi lengkap (nama, tagline, deskripsi, karakteristik, kesulitan 1–5, fasilitas, pengali harga jual, waktu gigit, biaya stamina, `available`). Hanya Empang yang tersedia. `LOCATION_ORDER` diekspor.
- `src/game/config/fish.ts`: 13 spesies tambahan untuk Danau Tenang, Sungai Deras, Rawa, Waduk Dalam, dan Laut (lokasi belum tersedia).
- `src/game/render/themes.ts`: tema visual untuk lima lokasi tambahan.
- `src/game/world/homeWorld.ts` (+ test): dunia rumah murni — koordinat, spawn pintu dan Ojek, interactable (rumah, toko, Ojek), gerak dengan batas walkable, kamera mengikuti pemain.
- `src/game/input/inputState.ts`: gabungan joystick dan keyboard (WASD/panah, E/Enter).
- `src/game/render/HomeScene.ts`, `drawCharacter.ts` (jalan dengan animasi), `drawMotorbike.ts`: scene PixiJS rumah dengan rumah, toko, pos Ojek, pepohonan.
- `src/ui/GameShell.tsx`: pengatur alur. Selalu mulai di rumah (`mode = 'home'`). Memegang state perjalanan dan panel yang terbuka.
- `src/ui/HomeView.tsx`: layar rumah (eksplorasi, joystick, tombol interaksi, HUD rumah, menu cepat).
- `src/ui/OjekDialog.tsx`: dialog singkat dengan Bang Ojek.
- `src/ui/TravelMenu.tsx` + `LocationPreview.tsx`: menu pilih lokasi (kartu, preview, detail, ikan, rarity, fasilitas, harga, status terkunci).
- `src/ui/TravelTransition.tsx` + `MotorbikeIcon.tsx`: animasi perjalanan gratis (~2,8 detik). Saat selesai, `controller.travel()` dipanggil dan scene memancing aktif.
- `src/ui/FishingView.tsx`: HUD memancing terpisah (stamina, umpan, joran, tas, Fishdex, perlengkapan, tombol Pulang, aksi casting/tunggu/reeling).
- `src/ui/RumahMenu.tsx`, `EquipmentModal.tsx`: menu rumah dan panel karakter/perlengkapan.
- `src/ui/Joystick.tsx`, `TopHud.tsx`: komponen joystick sentuh dan HUD atas responsif.
- `src/App.tsx` memakai `GameShell`. `GameScreen.tsx` dan `TravelModal.tsx` dihapus (digantikan alur baru).

## In Progress

- Verifikasi visual dan sentuh di browser (scene rumah, joystick, transisi, pemuatan PixiJS per mode).
- Penyempurnaan visual rumah (dekorasi, perlengkapan, inventaris visual) — belum dikerjakan; saat ini rumah berisi bangunan, toko, pos Ojek, dan pepohonan.

## Pending

- Dekorasi dan perlengkapan rumah yang bisa diatur (Phase 3).
- Kostum karakter berlapis (slot topi/baju/rambut/aksesori masih placeholder "segera hadir").
- Membuka lima lokasi lain (data sudah ada; perlu balance dan scene visual per lokasi).
- Backend autoritatif: Colyseus, PostgreSQL, reset harian server-side (Phase 2+).
- Audio nyata (saat ini placeholder path di `public/audio/`).

## Known Issues

- Belum diverifikasi di browser sungguhan; kemungkinan ada masalah tata letak atau sentuhan yang belum terlihat.
- Scene rumah dan scene memancing dimount ulang saat berpindah mode (sengaja, agar resource Pixi dilepas). Ini bisa terasa sedikit berat di perangkat lemah.
- Chunk JavaScript lebih dari 500 kB (peringatan Vite); belum dipecah.
- `npm audit` melaporkan kerentanan pada dependensi; belum ditinjau.
- Lima lokasi lain belum bisa dikunjungi (`available: false`); saat ini Ojek menolak pemesanan dan menampilkan "Belum tersedia".

## Technical Decisions

- **Hub-and-spoke**: rumah sebagai hub, setiap lokasi memancing adalah scene terpisah. Ojek Pancing adalah satu-satunya penghubung. Tidak ada dunia tanpa batas, sehingga tiap lokasi punya identitas visual sendiri.
- **Perjalanan gratis** (revisi user). Tidak ada biaya koin atau stamina untuk naik Ojek.
- **Selalu mulai di rumah**. `GameShell` memulai `mode = 'home'` tanpa membaca lokasi terakhir.
- **Lokasi belum tersedia** tetap tampil di menu (struktur pemilihan ada) tetapi tidak bisa dipesan.
- **Pemisahan HUD**: `HomeView` tidak memuat kontrol memancing; `FishingView` tidak memuat joystick.
- **Kamera mengikuti pemain** di rumah; posisi scene dalam koordinat dunia rumah (`homeWorld.ts`), murni dan teruji.
- **Input**: joystick sentuh dan keyboard berjalan bersamaan (`inputState.ts`).
- Logika murni TypeScript di `src/game`, RNG berbasis seed, konfigurasi ekonomi di `src/game/config`, tuning memancing di `fishingMachine.ts`.
- Reset harian Asia/Jakarta (WIB). Username divalidasi di klien saja; keunikan dan otoritas ditunda ke Phase 2/4.
- AudioManager placeholder; file hilang diabaikan.

## Testing Results

Dijalankan di sandbox pada sesi revisi ini:
- `npm test` (Vitest): **8 file, 55 tes lulus** (termasuk 9 tes dunia rumah di `homeWorld.test.ts`).
- `npm run typecheck` (`tsc -b --noEmit`): **bersih**.
- `npm run build`: **berhasil** (peringatan ukuran chunk).
- `npm run dev` (Vite): server merespons HTTP 200. Port 5173 sudah dipakai proses lain saat itu; server ini naik di 5174.

**Belum dilakukan**: pengujian di browser sungguhan (tidak ada browser headless di sandbox; Playwright tidak terpasang dan unduhan browser tidak tersedia). Uji manual yang harus dilakukan: buka game → di rumah → jalan dengan joystick dan keyboard → interaksi Ojek → pesan Empang → animasi → memancing satu lemparan penuh → Pulang → kembali ke rumah.

Tes balance (sebelum revisi): 300 seed, bot pegang-tegangan, joran Bambu Sederhana, cacing, Empang: Mujair, Lele, Nila, Gurami 266/266 tertangkap; Mas Koki 213 tertangkap, 45 line_broken, 8 escaped.

## Next Tasks

1. Verifikasi di browser: alur rumah → Ojek → perjalanan → memancing → pulang, di desktop dan layar sentuh.
2. Pastikan joystick dan tombol interaksi nyaman di layar kecil; sesuaikan ukuran dan posisi.
3. Pecah bundle (dynamic import) atau kurangi ukuran untuk menghilangkan peringatan chunk.
4. Tinjau `npm audit`.
5. Tambah dekorasi dan perlengkapan rumah (Phase 3).
6. Buka lokasi kedua (Danau Tenang) dengan scene visual sendiri dan balance.
