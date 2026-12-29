# CATATAN PENGEMBANGAN — IKAN NGAMBEK

Catatan utama pengembangan (sesuai Part 25 spesifikasi). Diperbarui setiap menyelesaikan bagian penting.

## Current Phase

**Phase 1 — Core Gameplay** (implementasi selesai di kode, verifikasi visual di browser belum dilakukan; lihat *Testing Results*).

## Completed

Phase 1 (berjalan lokal, tanpa server):

- Repository dasar: React 19, TypeScript (strict), Vite 6, PixiJS 8, Vitest.
- Scene Empang: langit, matahari, pepohonan, air animatif dengan gelombang dan teratai, dermaga, kursi memancing, ember, alang-alang, ikan berenang sebagai dekorasi.
- Karakter pemain (layer: kaki, badan, kepala berkedip, topi, lengan, joran) dengan animasi napas, pose casting/menunggu/menarik.
- Melempar: power meter berosilasi, zona lemparan sempurna, kail pinggir (tanpa biaya), pendaratan dengan splash dan riak.
- Menunggu: waktu gigit per lokasi, dipengaruhi umpan dan kualitas lemparan; kemungkinan tidak ada gigitan.
- Gigitan: jendela TARIK 1,6 detik.
- Reeling: tegangan, zona aman, progres, bursts, senar putus, ikan kabur (senar kendor atau meter kabur).
- Tangkapan: penentuan spesies (berbobot rarity + umpan), berat, nilai; kartu hasil tangkapan dengan rarity, berat, nilai, lokasi, rekor pribadi, spesies baru.
- Enam rarity (Common–Mythical), 5 ikan Empang (termasuk Ikan Mas Koki Ngambek sebagai Legendary).
- Inventory/Tas: kapasitas 20, urutan (terbaru/nilai/berat/rarity), pilih satu/banyak, jual, riwayat koin.
- Ekonomi: koin awal 100, batas jual 60 Coins/hari (reset WIB), ledger transaksi, penemuan pertama sekali per spesies, bonus rekor pribadi.
- Fishdex: silhouette untuk ikan yang belum ditemukan, progres, berat terbaik, jumlah tangkapan.
- Stamina: regenerasi bertahap, dikurangi saat lemparan masuk air.
- Umpan: cacing gratis (cooldown 30 detik), umpan kecil/ikan/spesial di toko; umpan berkurang per pemakaian.
- Joran: ketahanan berkurang per trip; joran rusak tidak bisa dipakai.
- Ojek Pancing: pilihan lokasi (hanya Empang tersedia, lima lainnya ditandai "Segera hadir").
- Pengaturan: suara on/off, volume efek & musik, hapus progres dengan konfirmasi.
- Login lokal sederhana: nama pemancing dengan validasi.
- Penyimpanan lokal dengan skema versi dan validasi save.
- Audio manager (placeholder path, file hilang diabaikan).
- Dokumentasi: README, CATATAN, docs/ARCHITECTURE, docs/ASSETS, docs/UI.

## In Progress

- Verifikasi visual dan responsif di browser (lihat *Known Issues*).

## Pending

Belum diimplementasikan. Mengikuti roadmap Part 23 dan spesifikasi:

**Phase 1 (sisa)**
- Animasi berjalan karakter (saat ini hanya idle dan memancing).
- Verifikasi visual di browser dan tes e2e (Playwright). Belum bisa dijalankan di sandbox: unduhan Chromium diblokir.

**Phase 2 — Data dan Ekonomi (backend)**
- Backend Node.js + TypeScript, PostgreSQL (skema, migrasi), REST API.
- Pemindahan logika otoritatif ke server: fishing (cast/reel/catch), inventory, ekonomi, toko, stamina, makanan, ledger.
- Idempotency key dan anti-replay pada aksi klien.
- Makanan (Food) dan efek pemulihan stamina; equipment dan kapasitas ember tambahan.
- Menghapus dependensi pada `localStorage` sebagai sumber kebenaran (tetap sebagai cache).

**Phase 3 — Dunia dan Karakter**
- Home (ruang berkumpul), kustomisasi karakter dengan layered sprite, equip/unequip, owned/locked items.
- Lima lokasi lain: Danau Tenang, Sungai Deras (arus), Rawa, Waduk Dalam, Laut (data ikan, rarity, tema, animasi).
- Ikan per lokasi, harga per lokasi, kursi, dermaga, perahu.
- Audio per lokasi, animasi lingkungan.

**Phase 4 — Multiplayer dan Live Systems**
- Akun dengan PIN (Argon2id/bcrypt), rate limiting login, lockout sementara, sesi aman, RBAC.
- Colyseus: room free roam (maks. 8 pemain), sinkronisasi posisi/animasi, reconnect.
- Turnamen (host 1.000 Coins, 2–20 peserta, 5–7 menit, skor total berat, reward podium jika ≥5 peserta, maks. 3 kemenangan reward/akun/hari).
- Daily login (streak, WIB), daily spin (server-side), daily quest.
- Developer Panel terpisah dengan permission backend dan audit log.
- Tutorial terstruktur.
- Chat dan emote (fondasi, tidak wajib di fase pertama).

**Lintas fase**
- Tes: registrasi, login, PIN salah, rate limit, duplikasi transaksi, reset harian, akses developer tidak sah, kapasitas room/turnamen, ban.
- Konfigurasi lingkungan (`.env.example` sudah ada), dokumentasi server dan database requirements.
- Deployment: **tidak dilakukan** (memerlukan persetujuan pemilik).

## Known Issues

1. **Belum diverifikasi visual di browser.** Sandbox tidak bisa mengunduh Chromium, sehingga tampilan PixiJS, layout mobile/desktop, dan interaksi sentuh hanya diverifikasi melalui build, type-check, tes logika, dan server dev yang melayani modul (HTTP 200). Perlu uji manual atau Playwright di lingkungan dengan browser.
2. **Ekonomi Phase 1 belum tervalidasi server.** Klien dapat memodifikasi `localStorage`. Ini diterima sementara dan menjadi prioritas Phase 2.
3. **Tangkapan belum tahan terhadap disconnect**: tidak ada koneksi pada Phase 1, sehingga aturan Connection Failure belum berlaku.
4. **Chunk JavaScript ±530 kB** (sebagian besar PixiJS). Peringatan Vite muncul saat build; akan dioptimasi (code splitting) saat fase berikutnya.
5. **Audio belum ada.** Semua path adalah placeholder; file dari pemilik belum tersedia.
6. **Keseimbangan** dihitung dari simulasi bot sederhana (lihat *Testing Results*): ikan legendaris ±70–80% berhasil ditangkap oleh bot naif, sehingga mungkin terlalu mudah bagi pemain yang reaktif. Belum ada data playtest manusia.
7. **Ember penuh**: ikan tetap dihitung di Fishdex tetapi tidak disimpan. Ini sesuai aturan "jangan masukkan ikan secara paksa", namun perlu dipertimbangkan apakah hasilnya tetap dicatat.

## Technical Decisions

| Keputusan | Alasan |
| --- | --- |
| React 19 + Vite 6 + TypeScript strict | Stack utama spesifikasi (Part 03). |
| PixiJS 8 untuk scene, React untuk HUD/modal | Scene realtime di Pixi; UI tekstual di DOM agar aksesibel dan mudah di-style. |
| Logika game sebagai fungsi/kelas murni | Dapat diuji tanpa browser dan dipindah ke server nanti tanpa menulis ulang. |
| `FishingMachine` deterministik dengan RNG terinjeksi | Tes reproducible; RNG bisa diganti dengan RNG server. |
| Stamina dan umpan dikomit saat kail masuk air | Lemparan gagal ke pinggir tidak menghabiskan sumber daya. |
| Idempotency via `tripId` dan `settledTrips` | Mencegah reward ganda (Part 14/16/19). |
| Batas jual per hari WIB (`Intl` zona `Asia/Jakarta`) | Spesifikasi: reset harian mengikuti WIB. Waktu dari klien hanya untuk Phase 1; server menentukan di Phase 2. |
| Ember dibatasi 20; penuh = tidak disimpan + notifikasi | Spesifikasi: jangan masukkan paksa, beri notifikasi. |
| Joran berkurang per trip | Keausan equipment; belum ada perbaikan (Phase 2). |
| Cacing gratis via cooldown 30 detik | Spesifikasi: worm harus bisa didapat gratis melalui mekanisme game. |
| Umpan dan stamina diberi satu bentuk konfigurasi | Mudah diubah melalui Developer Panel nanti. |
| Login lokal berdasarkan nama tanpa PIN | PIN dan akun server adalah Phase 4; LoginScreen diberi catatan. |
| Ojek Pancing menampilkan lokasi lain sebagai "Segera hadir" | Tombol tidak berfungsi dilarang (Part 26); lokasi belum diimplementasikan tidak dipilih. |
| Sprite prosedural berlapis | Placeholder sesuai Part 21 sambil menyiapkan pipeline aset. |
| Orientasi potret sebagai utama | Gameplay memancing satu tangan di mobile; desktop mendapat layout menyamping. |
| Tidak ada payment, tidak ada deployment | Part 27 dan 29. |

## Testing Results

Dijalankan pada commit kerja saat ini (dicatat di bawah):

- `npx vitest run`: **46/46 tes lulus** (7 file tes berjalan).
  - RNG: determinisme, rentang nilai, weightedPick.
  - Roller tangkapan: hanya ikan di lokasi, berat dalam rentang, urutan kelangkaan, pengaruh umpan, nilai.
  - Mesin memancing: lemparan ke pinggir, gigitan, tap TARIK, lewat jendela gigitan, reeling terkendali (ikan biasa tertangkap), senar putus saat ULUR terus, ikan kabur saat tidak ULUR.
  - State pemain: penemuan pertama sekali, idempotency trip, rekor pribadi, ember penuh, keausan joran, batas jual harian, reset WIB, regenerasi stamina, cooldown cacing, pembelian umpan, validasi save.
  - Session: stamina rendah ditolak, tanpa umpan ditolak, lemparan ke pinggir tidak memakai sumber daya, lemparan sah memakai stamina dan umpan, trip penuh menghasilkan tepat satu tangkapan, tidak bisa melempar saat memancing.
  - Controller: press/release, lemparan, versi snapshot, penjualan.
  - Validasi username.
- `npx tsc --noEmit`: tanpa error.
- `npm run build`: berhasil (peringatan ukuran chunk, lihat Known Issues).
- Server dev (`npm run dev`) melayani `index.html` dan modul sumber (HTTP 200).
- Simulasi keseimbangan (bot naif: tahan ULUR saat tegangan di bawah 55% batas joran), 300 gigitan per spesies:
  - Mujair, Lele, Nila, Gurami: 266/266 tertangkap (tanpa putus).
  - Mas Koki Ngambek: 213 tertangkap, 45 senar putus, 8 kabur.
  Simulasi ini hanya dijalankan sementara dan tidak disimpan sebagai tes.

**Tidak dijalankan:** tes browser/e2e/responsive (Playwright tidak bisa mengunduh Chromium di sandbox), tes multiplayer, tes API, tes keamanan (belum ada backend).

## Next Tasks

1. Verifikasi visual di browser (desktop dan viewport mobile 390×844): layout HUD, scene, tombol aksi, meter, modal. Perbaiki jika ada tumpang-tindih.
2. Tambahkan animasi jalan karakter (Part 04/21) atau tandai sebagai tugas Phase 3 jika diputuskan pemilik.
3. Mulai Phase 2: skema PostgreSQL dan backend Node.js; pindahkan logika `FishingMachine` hasil (roll ikan/berat) dan `applyCatch`/`sellFish`/`buyBait` ke server.
4. Tes e2e Playwright setelah Chromium tersedia.
