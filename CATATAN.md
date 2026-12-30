# CATATAN PENGEMBANGAN — fishingKampung

Catatan utama pengembangan. Diperbarui setiap menyelesaikan bagian penting.

## Current Phase

**Phase 1 (revisi hub-and-spoke) + Siklus siang/malam + Admin Mode awal.** Dunia rumah, alur Ojek, dan siklus waktu sudah ada. Backend lokal dengan login, role server-side, dan dashboard admin sudah berjalan dan diuji lewat API serta browser (Chromium headless). Verifikasi alur **DEV di dalam game sebagai admin** di browser belum dilakukan.

## Completed

Sistem memancing (dipertahankan dari Phase 1 awal):
- Melempar: power meter, zona lemparan sempurna, pendaratan dengan splash.
- Menunggu gigitan (waktu per lokasi, dipengaruhi umpan & kualitas lemparan; kemungkinan tidak ada gigitan).
- Gigitan: jendela TARIK 1,6 detik. Reeling: tegangan, zona aman, progres, bursts, senar putus, ikan kabur.
- Aturan connection-failure dan degradasi lure dipertahankan; tanpa disconnect exploit.
- Tangkapan: penentuan spesies (berbobot rarity + umpan), berat, nilai; kartu hasil tangkapan.
- Rarity Common–Mythical. Inventory/Tas (kapasitas 20, urutan, jual satu/banyak). Fishdex. Stamina. Umpan. Joran (ketahanan).
- Ekonomi: koin awal 100, batas jual 60 Coins/hari (reset WIB), ledger, penemuan pertama, bonus rekor.
- Pengaturan (suara, hapus progres dengan konfirmasi), audio manager placeholder.

Siklus siang/malam (commit `45bfd08`):
- Stamina terkuras saat berjalan di rumah (`ECONOMY.walkStaminaPerSecond = 1`, dikirim tiap 0,5 detik dari `HomeScene`). Stamina habis membatasi memancing dan memberi hint untuk pulang dan tidur.
- Tombol **Tidur di kasur** di menu rumah: stamina penuh, waktu kembali ke siang (`sleepThrough`).
- Waktu disimpan di `PlayerState.clock` (`'day' | 'night'`). Save lama tanpa field ini dianggap siang.
- Pilihan **Siang / Malam** di menu Ojek saat berangkat. Waktu berlaku untuk rumah dan lokasi memancing sampai pemain tidur.
- Mode malam: lapisan gelap di rumah dan empang, senter di perahu (`PondScene.drawNight`). Ikan malam tampil "Unknown" dengan tarikan "?" di panel tarik. Kumpulan ikan dan aturan gigitan sama dengan siang.
- Tes: `src/game/state/timeAndStamina.test.ts`.

Tidur dan langit malam (revisi lanjutan):
- Tidur dilakukan di rumah lewat menu Rumah (E di pintu). Dua opsi: **Tidur sampai pagi** (14 detik, berakhir pagi) dan **Tidur sebentar sampai malam** (6 detik, hanya saat siang). Malam hanya menawarkan tidur sampai pagi.
- Stamina naik bertahap saat tidur (7 per detik, `SLEEP_STAMINA_PER_SECOND`), tidak langsung penuh. Overlay menampilkan progres waktu dan stamina.
- Pemain bisa **bangun kapan saja** lewat "Bangun sekarang". Bangun lebih awal tidak mengubah waktu (siang tetap siang, malam tetap malam) dan stamina sesuai progres.
- Hasil (stamina dan waktu) ditulis ke state hanya saat bangun (`finishSleep`). Logika murni di `src/game/state/sleep.ts` (+ `sleep.test.ts`).
- Reload di tengah tidur membatalkan tidur tanpa menambah stamina. Ini sengaja: tidak ada celah pemulihan.
- Displacement air empang: `src/game/render/waterDisplacement.ts`. Peta offset procedural (value noise periodik 512 px, tanpa aset), digeser pelan tiap frame, dengan `DisplacementFilter` PixiJS 8 pada lapisan garis air (`PondScene.water`). Kekuatan 9 dengan ayunan kecil. Dimatikan jika pengguna memilih reduced motion. Air dan ikan di empang tetap kuat; UI React tidak terdistorsi.
- Cahaya tepi siang-malam di pohon dan gunung: sisi kanan atas (arah matahari atau bulan) diberi garis cahaya. Siang: hangat (0xfff3c4). Malam: dingin (0xbcd4ff) dan berkedip pelan. Digambar ulang saat waktu berganti (`drawRim`). Layer gunung di bawah bangunan agar tidak melintasi rumah (`hillRimGfx`, `buildingGfx`).
- Paket visual lanjutan (commit ini):
  - **Detail mesh (2D)**: tepi terang dan gelap (`bevel`), paku (`rivets`), papan dan sisi kotak (`drawCrate`), cincin logam tong (`drawBarrel`). Vektor, bukan mesh 3D.
  - **Set dressing**: kayu bakar, pot bunga, tong, kotak, dan batu di rumah; kotak, tong, dan batu di dermaga empang (`src/game/render/sceneDressing.ts`). Tidak menghalangi interaksi.
  - **PBR materials (2D)**: `materials.ts` dengan roughness per material (kayu 0,6; logam 0,2; tanah liat 0,85; batu 0,9; kain 0,95). Roughness hanya mengatur highlight tepi (`glossEdge`), bukan shading fisik.
  - **Vegetasi instanced**: rumput (260) dan semak (14) di rumah dibuat dari SATU tekstur (`app.renderer.generateTexture`) lalu dipakai ulang sebagai sprite. Pixi membatch ke beberapa draw call.
  - **God rays**: lima berkas poligon alpha rendah dari matahari atau bulan (`atmosphere.ts`). Bukan volumetrik sungguhan; kedip pelan.
  - **Volumetric smoke (2D)**: asap cerobong dari sprite puff lembut yang naik, membesar, dan memudar (`ChimneySmoke`). Bukan simulasi fluida.
  - **Color grading**: lapisan alpha hangat (siang) atau biru (malam) di atas scene (`drawGrade`). Bukan LUT. Sengaja tidak memakai blend multiply: multiply di dalam stage berfilter memicu error batcher Pixi.
- Perbaikan stabilitas (penting): error `Cannot read properties of null (reading 'clear')` di `batch.break`. Penyebab: di dev, `StrictMode` menjalankan effect dua kali. Instance pertama dibongkar saat `app.init()` masih berjalan, lalu `app.destroy()` memanggil `GlobalResourceRegistry.release()` Pixi yang mengosongkan pool batch global, dan app kedua yang masih hidup rusak. Perbaikan: app yang dibongkar sebelum selesai init tidak di-destroy, cukup dilepas WebGL context-nya (`renderSafety.ts`). Juga `setNight` tidak menggambar ulang setelah scene dibongkar.
- Tekstur alam: vegetasi dan detail yang lebih awal (`surfaceDetail.ts`): bintik daun di kanopi pohon dan semak, guratan kulit kayu di batang, helai rumput di padang dan tepi bank, serta guratan dan sisi terang-gelap di punggung gunung. Digambar sekali saat scene dibangun (statis), jadi tidak menambah biaya per frame.
- Paket efek permukaan 2D (`src/game/render/surfaceFx.ts`). Semua tekstur dibuat sekali (canvas) dan dipakai ulang oleh sprite:
  - **Procedural noise:** value noise periodik (`valueNoise`), dasar caustics.
  - **Caustics:** pola ridged noise (pangkat 22, tipis) bergerak pelan di air, blend additive, alpha 0,1.
  - **Fresnel:** gradien horizon di air, plus kilau bulan atau matahari yang berkedip (`glint`).
  - **Soft shadow:** sprite bayangan radial di bawah perahu, rumah, toko, pos Ojek, dan karakter.
  - **Refraction:** ikan di bawah permukaan (`swimmers`) didistorsi peta displacement (kekuatan 4), hanya pada area ikan.
  - **PBR 2D:** kilap kayu perahu (`specularStrip`) dengan roughness 0,3; sorot tipis dan terang, bukan shading fisik.
  - **GI 2D:** pantulan hangat dari lampu jendela ke tanah rumah dan pantulan perahu ke air (glow additive). Bukan radiosity.
- Filter layar penuh di empang dihapus (`sceneWarp`) untuk menjaga ringan. Empang sekarang memakai displacement air (kekuatan 9) dan refraksi ikan (kekuatan 4), keduanya terbatas pada area yang perlu.
- Subsurface scattering (pendekatan 2D murah): `src/game/render/subsurface.ts`. Ikan (swimmer dan ikan yang dilawan) dan karakter digambar ulang sedikit lebih besar (1,06–1,12x) di belakang sprite asli, dengan warna dicampur ke warna cahaya dan blend additive, alpha 0,3–0,35. Yang terlihat hanya tepi hangat (siang) atau dingin (malam), seperti cahaya yang menembus sirip dan tepi tubuh. Tanpa blur, jadi biayanya kecil: satu gambar ulang per ikan dan karakter.
- Efek roughness: grain statis 128 px (`src/game/render/roughness.ts`) di atas scene rumah dan empang, alpha 0,045. Murah: tekstur dibuat sekali, tanpa filter dan tanpa perhitungan per frame. Dipilih agar tetap ringan.
- Distorsi seluruh scene: rumah (kekuatan 3) dan empang (kekuatan 3) memakai filter displacement di `app.stage`, lembut seperti fatamorgana panas. Sprite peta ikut scene.
- Langit malam: bulan purnama dan bintang berkedip di rumah dan empang (`src/game/render/nightSky.ts`). Matahari diganti bulan, awan memudar. Senter perahu tetap ada.

Revisi hub-and-spoke (commit `8f0ec39`):
- `src/game/config/locations.ts`: enam lokasi lengkap (nama, tagline, deskripsi, karakteristik, kesulitan 1–5, fasilitas, pengali harga jual, waktu gigit, biaya stamina, `available`). Hanya Empang yang tersedia. `LOCATION_ORDER` diekspor.
- `src/game/config/fish.ts`: 13 spesies tambahan untuk lima lokasi lain. `src/game/render/themes.ts`: tema visual untuk lima lokasi tambahan.
- `src/game/world/homeWorld.ts` (+ test): dunia rumah murni — koordinat, spawn, interactable (rumah, toko, Ojek), gerak, kamera.
- `src/game/input/inputState.ts`: gabungan joystick dan keyboard.
- `src/game/render/HomeScene.ts`, `drawCharacter.ts`, `drawMotorbike.ts`: scene PixiJS rumah.
- `src/ui/GameShell.tsx`: pengatur alur. Selalu mulai di rumah (`mode = 'home'`).
- `src/ui/HomeView.tsx`, `OjekDialog.tsx`, `TravelMenu.tsx` + `LocationPreview.tsx`, `TravelTransition.tsx` + `MotorbikeIcon.tsx`, `FishingView.tsx`, `RumahMenu.tsx`, `EquipmentModal.tsx`, `Joystick.tsx`, `TopHud.tsx`.
- `GameScreen.tsx` dan `TravelModal.tsx` dihapus.

Admin Mode (sesi ini, belum di-commit pada saat catatan ini ditulis):
- **Backend** `src/server/`: HTTP server Node (tanpa framework tambahan), router modular (`routes/auth.ts`, `player.ts`, `admin.ts`, `dev.ts`), layanan per domain (`services/`), skema PostgreSQL (`db/schema.ts`).
- **Akun & sesi**: register dan login (`auth/password.ts` scrypt, `auth/sessions.ts`, `auth/rateLimit.ts`), cookie `ikan_sid` httpOnly, SameSite=Lax, TTL 7 hari, token disimpan sebagai hash SHA-256.
- **Role** disimpan di `accounts.role` dan dibaca dari DB pada setiap request. Username tidak pernah menentukan akses.
- **Proteksi**: mutasi memeriksa `Origin` dan `sec-fetch-site`; body dibatasi 16 KB; JSON saja; traversal statis diblokir; mode pemeliharaan.
- **Admin dashboard** `src/admin/` (terpisah dari Player Mode, dipilih di `src/main.tsx` untuk path `/admin*`): Overview, Player, Fish, Location, Economy, Tournament, Room, Event, Audit Logs, Settings. Gerbang sesi di `AdminRoot.tsx`: anonim → login admin, non-ADMIN → "Akses ditolak", ADMIN → shell.
- **Dev character** (`routes/dev.ts`): teleport, room-hop, spawn grant, monitor. Hanya ADMIN. Setiap aksi diaudit.
- **Grant**: spawn dari dev diklaim pemain lewat `/api/player/grants`; idempotent per trip (`grant-<id>`); tidak mengubah koin atau durabilitas joran.
- **Audit log** untuk aksi sensitif: login admin, ban, role, setting, event, turnamen, ketersediaan lokasi, dan lainnya.
- **CLI promosi**: `npm run admin:promote -- <username> ADMIN`. Harus dijalankan saat server **berhenti** (lihat Technical Decisions).
- `npm run dev` menjalankan server API (port 8787) dan Vite (port 5173) bersamaan; Vite memproxy `/api`.

## In Progress

- Verifikasi alur DEV di dalam game (panel DEV untuk admin, teleport lewat tombol di UI) di browser. Endpoint-nya sudah teruji lewat API; klik-nya belum.
- Verifikasi Player Mode penuh di browser pada siang hari dengan tangkapan nyata (kartu, Fishdex).
- Penyempurnaan visual rumah (dekorasi, perlengkapan, inventaris visual).

## Pending

- Dekorasi dan perlengkapan rumah yang bisa diatur (Phase 3).
- Kostum karakter berlapis (slot topi/baju/rambut/aksesori masih placeholder).
- Membuka lima lokasi lain (data sudah ada; perlu balance dan scene visual per lokasi).
- Colyseus dan server autoritatif untuk memancing (saat ini hanya telemetri dan grant yang lewat server; catch dan jual divalidasi shape-nya saja).
- Reset harian server-side yang lengkap (saat ini WIB dihitung di server untuk statistik dan di klien untuk batas jual).
- Audio nyata (saat ini placeholder path di `public/audio/`).
- Supabase / Vercel / Google Drive: belum dipakai. Hanya dinyalakan bila pengguna meminta.

## Known Issues

- Chromium headless tidak memiliki font emoji; ikon di tombol tampil sebagai kotak. Ini masalah lingkungan uji, bukan kode.
- PGlite mode file hanya satu penulis. Menjalankan `admin:promote` saat server hidup tidak terlihat oleh server (role lama). Solusi: hentikan server dulu.
- Rate limit login di memori; direset saat server restart.
- Chunk JavaScript lebih dari 500 kB (peringatan Vite); belum dipecah.
- `npm audit` melaporkan kerentanan dependensi; belum ditinjau.
- Akun uji belum punya ikan di Fishdex, sehingga kartu dan Fishdex dengan preview ikan belum dilihat dengan data nyata.
- Ikan malam "Unknown" hanya diverifikasi di tampilan panel tarik, belum pada saat gigitan nyata.
- Stamina di HUD bisa tampak tidak berubah selama beberapa detik pertama karena sinkronisasi 0,5 detik.
- Dua filter displacement layar penuh di empang bertentangan dengan tujuan ringan. Jika performa di HP buruk, filter scene empang (`sceneWarp`) dimatikan lebih dulu.
- Tekstur alam dibuat dari detail vektor statis (bukan gambar). Rumput dan bintik daun tidak berubah terhadap siang-malam; hanya cahaya tepi yang bereaksi.
- Tidak ada PBR, GI, atau fresnel fisik. Semua visual lanjutan (set dressing, god rays, asap, grading) adalah pendekatan 2D untuk kesan visual. Semua pendekatan 2D untuk kesan visualnya saja.
- Uji FPS di headless (software GL) menunjukkan sekitar 3 FPS, baik sebelum maupun sesudah paket ini (baseline 3,5). Angka ini tidak mewakili HP. Pengukuran di perangkat sungguhan belum dilakukan.
- Di headless, klik Playwright pada tombol Pulang timeout karena frame sangat lambat; klik lewat JavaScript berhasil. Ini masalah lingkungan uji, bukan bug UI.
- Subsurface scattering hanya untuk ikan yang berenang, ikan yang dilawan, dan karakter. Ikan yang sudah ditangkap (kartu) belum memakai halo.
- Error batcher Pixi hanya teramati di dev (StrictMode). Perbaikannya diuji 3 kali alur rumah tanpa error dan 1 kali alur malam sampai memancing tanpa error. Alur malam penuh sampai rumah masih lambat di headless.
- Displacement diuji secara visual (screenshot) di rumah dan empang. Belum diuji di perangkat sentuh. Dua filter layar penuh di empang (air dan scene) bisa berat di HP lama.
- Tidur masih berupa menu dari pintu rumah (bukan interior rumah yang bisa dijelajahi). Interior adalah pekerjaan berikutnya.
- Lima lokasi lain belum bisa dikunjungi (`available: false`). Admin dapat teleport untuk debugging (lewat `/api/dev/teleport`).
- Scene rumah dan scene memancing dimount ulang saat berpindah mode (sengaja, agar resource Pixi dilepas).

## Technical Decisions

**Server turnamen (room) — tahap 1**
- Tabel baru (SQLite-style idempoten di `schema.ts`): `tournament_rooms` (kode, lokasi, admin, status waiting/active/finished/cancelled, durasi 5–7 menit, waktu mulai dan selesai) dan `tournament_room_players` (keanggotaan).
- Aturan di server (`services/tournamentRooms.ts`): 2–20 pemain; admin tidak masuk daftar pemain; mulai hanya oleh admin pemilik room dan minimal 2 pemain; batal hanya sebelum mulai; room aktif tidak bisa dimasuki pemain baru; join ulang ke room yang sama tetap sama (putus-sambung); skor = total berat tangkapan di lokasi room selama room berjalan, seri dimenangkan ikan terberat; room otomatis selesai saat waktu habis.
- Endpoint: admin `POST /api/admin/tournament-rooms`, `/:id/start`, `/:id/cancel` (dicatat audit log `tournament_room.*`); pemain `POST /api/tournament-rooms/join`, `/:id/leave`, `GET /api/tournament-rooms/:id`.
- Keputusan: **admin saja dulu, tanpa biaya 1000 koin**. Saldo koin masih di perangkat, jadi biaya dan pengembalian belum bisa dijaga server. Perlu saldo server dulu.
- Belum ada: biaya koin, hadiah 500/350/150 dan batas 3 per akun per hari (perlu saldo server), tebaran ikan admin dari daftar dev khusus turnamen, penandaan ikan turnamen (tidak bisa dijual), pembatasan lokasi saat pemain sedang di room, dan panel admin di laptop.
- Tes: `src/server/tournamentRooms.test.ts` (aturan murni dan alur API).

**Profil dan Turnamen (tahap UI)**
- **Profil** (`ProfileModal.tsx`, tombol 👤 Profil di rumah): nama, saldo Coin Fish, koleksi ikan, total tangkapan, ikan terberat (dari Fishdex), tombol dandani karakter, musik dan efek, keluar akun. Data nyata dari state lokal. Turnamen diikuti dan juara masih 0 dengan tanda "belum terhubung".
- **Ganti PIN** sudah tersedia (`POST /api/auth/pin`): wajib PIN lama, PIN baru 4–6 angka, disimpan sebagai hash scrypt, percobaan dibatasi, sesi perangkat lain dicabut, dicatat di audit log. Pendaftaran masih memakai kata sandi dan akun lama belum dimigrasi ke PIN; itu tahap berikutnya.
- **Ulangi tutorial** belum bisa: tutorial belum dibuat di game ini.
- **Turnamen** (`TournamentModal.tsx`, tombol 🏆 Turnamen): layar lobi, ruang tunggu, main, dan hasil. Semua datanya CONTOH dan diberi label. Belum ada server turnamen, jadi tidak ada room, biaya 1000 coin, atau hadiah yang nyata.
- Aturan turnamen dari brief yang belum dibangun di server: room code, 2–20 pemain, 5–7 menit, nilai dari total berat (seri: ikan terberat), admin menebar ikan dari daftar dev khusus turnamen, ikan turnamen tidak bisa dijual, pemulihan koneksi, hadiah 500/350/150 dengan minimal 5 pemain dan maksimal 3 hadiah per akun per hari.
- Panel admin di laptop belum dibuat.
- Audio: `public/audio/always with me ~ ghibli.mp3` sudah masuk, belum dipakai kode.

**Transformasi FishingKampung (brief visual & atmosfer): progres**

Sudah ada sebelumnya: tekstur alam, air berdistorsi, roughness, SSS, caustics, fresnel, bayangan, rim cahaya siang-malam, god rays, asap cerobong, kupu-kupu dan awan bergerak di rumah, tema per lokasi (`themes.ts`).

Ditambahkan:
- **Latar scene memancing** (`PondScene.ts`): ilustrasi lokasi dipasang sebagai latar paling belakang (cover). Saat malam diberi warna biru gelap. Dimuat dengan `Image` biasa, bukan Pixi Assets (pemuatan Pixi Assets di sini tidak selesai). Jika gagal, latar warna tema tetap dipakai.
- **Ilustrasi enam lokasi** di `public/assets/locations/<id>.png` (empang, danau_tenang, sungai_deras, rawa, waduk_dalam, laut). Dipakai di kartu perjalanan ojek (`LocationPreview`). Jika gambar gagal dimuat, kembali ke pratinjau SVG dari warna tema.
- **UI cozy**: header modal memakai gradien hangat; tombol dan navigasi punya micro-interaction ringan. Kartu inventaris, toko, Fishdex, perlengkapan, dan baris pengaturan memakai krem dan bayangan lembut, naik sedikit saat hover (dimatikan untuk reduced motion). Layar turnamen dan profil belum ada di UI game, jadi belum dibuat.
- **Global illumination 2D (sebagian)**: pantulan cahaya lembut dari air ke karakter di scene memancing (`charGi`, mengikuti warna siang-malam), di samping `boatGi` yang sudah ada. Belum ada pantulan dari latar ke seluruh objek.
- **Animasi karakter**: idle (napas), walk, casting, waiting, reeling, dan **win** (kedua lengan naik, lompat kecil, senyum) selama 1,6 detik setelah ikan tertangkap. Animasi memegang ikan ke atas belum ada.
- **High-poly geometry**: game ini 2D (PixiJS), jadi tidak ada mesh 3D. Pendekatan 2D: ilustrasi resolusi tinggi untuk latar lokasi dan rumah, siluet dengan kurva halus, dan detail lapisan. Mesh 3D tidak dibuat.
- **Burung melintas** di langit rumah (`HomeScene.ts`, layer `birds`): dua burung dua-garis, terbang berulang dengan periode 22 dan 31 detik. Tidak tampil saat malam. Ringan: satu Graphics yang digambar ulang per frame.

Belum selesai (jangan diklaim selesai):
- Animasi karakter (idle, jalan, memancing, reel-in, menang) di atas sprite yang ada.
- UI cozy menyeluruh untuk inventaris, toko, turnamen, profil, pengaturan.
- Struktur audio sesuai brief (ambience, UI, memancing, tangkapan, lokasi). Saat ini `public/audio/music` dan `sfx`. File audio dari pemilik belum ada.
- Pemancing bersama, daftar tangkapan pemain lain, dan turnamen perlu verifikasi terhadap backend yang sudah ada.

**Halaman landing (publik, sebelum login)**
- Komponen: `src/ui/LandingPage.tsx`, dipasang di `App.tsx` sebelum form login. Pengunjung tidak perlu akun untuk melihatnya.
- Hero: `public/assets/landing/hero.png` (ilustrasi asli: pemancing di dermaga, maskot ikan cemberut, ikan melompat, rumah kampung, perahu). Teks dan tombol di kartu krem: kiri atas di desktop, bawah di HP, supaya gambar tetap terlihat.
- Fitur: 5 thumbnail di `public/assets/landing/feature-*.png`, kartu dengan hover naik ringan.
- "MULAI BERMAIN" membuka form login (`AuthScreen`, tombol Kembali). "JELAJAHI GAME" menggulir ke bagian fitur.
- Nama tampilan tetap **fishingKampung** (sesuai aturan nama game). Tagline dan deskripsi memakai teks dari brief.
- Login memakai username dan kata sandi/PIN yang tersimpan di server. Pendaftaran PIN dan migrasi akun lama belum dibuat.
- Aset dibuat dengan generate_image, gaya cat air kartun yang sama dengan latar layar depan.
- Perbaikan layout: teks deskripsi dan tagline di kartu hero tidak lagi melewati tepi kartu (max-width 100%). Dicek di lebar preview 886 px dan HP 390 px.

**Alur masuk (layar depan)**
- Buka game → layar depan (`TitleScreen`): logo, ilustrasi kampung dan empang (SVG inline), tiga langkah cara main, dan tombol **Mulai Main**. Login/daftar muncul setelah Mulai (`AuthScreen`, tombol ← Kembali).
- Jika ada pesan (mis. sesi habis), langsung ke login agar pesan tidak hilang.
- Latar layar depan: `public/title/title-bg.png` (ilustrasi cat air kampung, dibuat dengan generate_image, dipilih pengguna dari 2 opsi). Dipasang sebagai `background-image` cover; panel judul di bawah tengah dibuat semi-transparan. Gambar lokal, jadi tetap jalan offline.

**Tipografi**
- Teks biasa: Nunito (400, 600, 800). Judul, tombol, dan label: Baloo 2 (600, 700, 800). Dipasang lewat `@fontsource` dari npm (sandbox tidak bisa akses CDN Google Fonts). Diimpor di `src/main.tsx`.
- Label Pixi di rumah memakai Baloo 2; `HomeScene.mount` menunggu `document.fonts.load` agar tidak jatuh ke fallback.
- Admin tetap memakai font sistem agar terpisah dari gaya game (`admin.css`).

**Nama game: fishingKampung**
- Nama tampilan (judul, logo, README, admin, pesan server, package `fishingkampung`) diganti dari "Ikan Ngambek" ke "fishingKampung".
- Kunci penyimpanan `ikan-ngambek:save:v1` dan `ikan-ngambek:audio:v1` SENGAJA tidak diganti: mengubahnya membuat progres dan pengaturan pemain yang ada hilang. Kalau mau diganti, perlu migrasi kunci.
- Nama repositori GitHub dan nama branch tidak diubah.

**Dunia & game (revisi hub-and-spoke)**
- Rumah sebagai hub, setiap lokasi memancing adalah scene terpisah. Ojek Pancing adalah satu-satunya penghubung.
- Perjalanan gratis. Lokasi `available: false` tampil tetapi tidak bisa dipesan.
- Selalu mulai di rumah. Joystick dan keyboard berjalan bersamaan.
- Logika murni TypeScript di `src/game`, RNG berbasis seed.

**Siklus waktu (malam)**
- Stamina hanya terkuras saat berjalan dan memancing. Tidur adalah satu-satunya cara memulihkan stamina penuh dan kembali ke siang.
- Waktu dipilih saat berangkat dengan Ojek (bukan di rumah), supaya malam adalah pilihan memancing yang disengaja.
- Malam tidak mengubah kumpulan ikan atau peluang gigitan. Ikan malam hanya disamarkan sebagai "Unknown" dan dianggap berbahaya untuk semua, sesuai permintaan.
- Penyamaran hanya di klien. Hasil tangkapan tetap ditentukan oleh logika murni di `src/game`. Ini tidak dianggap otoritatif sampai server autoritatif untuk memancing dibangun.
- Tuning tegangan dan aturan putus senar tidak diubah pada fitur ini.

**Admin Mode**
- **Database**: PostgreSQL 17 via `@electric-sql/pglite` (in-process) untuk dev dan tes; database lokal di `.data/pgdata` (di-gitignore). Database produksi tidak disentuh. Tidak ada deployment.
- **Role server-side**: kolom `accounts.role`, dibaca dari DB setiap request. Admin hanya lewat CLI `admin:promote`. Tidak ada admin berdasarkan nama pengguna.
- **Sesi**: token acak 32 byte, hash SHA-256 di DB, cookie httpOnly `ikan_sid`, SameSite=Lax.
- **Password**: scrypt; akun tidak dikenal tetap menjalankan hash dummy agar waktu respons sama.
- **Mutasi**: wajib lolos pemeriksaan `Origin` / `sec-fetch-site`.
- **Telemetri klien** divalidasi bentuknya saja dan tidak dianggap otoritatif.
- **Teleport ke lokasi `available: false`** ditolak 409 untuk pemain. ADMIN boleh (dev bypass), dan setiap pemakaian diaudit.
- **Public config** (`/api/public/config`) hanya memuat mode pemeliharaan, pendaftaran, pengumuman, ketersediaan lokasi dan ikan, serta event.
- **Guard ikan**: ikan aktif terakhir di sebuah lokasi tidak bisa dinonaktifkan (409).
- **Prosedur promosi admin**: (1) hentikan server, (2) `npm run admin:promote -- <username> ADMIN`, (3) jalankan `npm run dev` lagi. Alasannya adalah keterbatasan single-writer PGlite file-mode, sudah diverifikasi.
- **Dev character** hanya tampil untuk ADMIN di klien; aksinya tetap divalidasi dan diaudit di server.

## Testing Results

Dijalankan di sandbox (tanggal 29 Desember 2026):

**Otomatis**
- `npx tsc --noEmit -p .`: **bersih** (exit 0).
- `npx vitest run`: **11 file, 100 tes lulus**. Termasuk `src/server/api.test.ts` (PGlite in-memory, HTTP server sungguhan), tes dunia rumah, grant, validasi, dan waktu/stamina.
- `npx vite build`: **berhasil** (peringatan ukuran chunk).

**API nyata** (server lokal, akun `Pemain_Uji` PLAYER dan `Admin_Uji` ADMIN lewat CLI)
- Login dan role dari server; pemain ditolak 403 di endpoint admin dan dev.
- Presence, grant spawn dan claim (klaim kedua 404), toggle ikan dan lokasi (penutupan Empang ditolak 409).
- Turnamen dengan leaderboard, event publik, mode pemeliharaan (pemain diblokir, admin tetap bisa), ban (sesi jadi 401) dan unban.
- Audit log tercatat (23 entri pada pemeriksaan terakhir).

**Browser nyata** (Chromium 131 headless, Playwright, viewport 390×844 mobile untuk pemain dan 1440×900 untuk admin)
- Pemain: layar masuk tampil; setelah login langsung ke **rumah** (screenshot tersimpan); tidak ada menu DEV; tidak ada tautan admin.
- Pemain membuka `/admin`: melihat "Akses ditolak", tanpa data admin.
- Admin: login di `/admin`; dashboard overview menampilkan data nyata (2 akun, 1 admin, turnamen aktif, event, grant tertunda, audit terbaru).
- Admin: 9 halaman lain (players, fish, locations, economy, tournaments, rooms, events, audit, settings) semua termuat dengan konten, tanpa error halaman.

**Siklus malam (browser, Chromium headless, 1280×800)**
- Stamina turun saat berjalan (penyimpanan 99,1 dan HUD 99 setelah 6 detik).
- Tombol Tidur: stamina 100, waktu kembali siang.
- Ojek → dialog → menu → pilih Malam → pesan Empang → memancing malam (senter, layar gelap) → Pulang → rumah.
- Screenshot: `/tmp/shots/ojek-night.png`, `/tmp/shots/night-arrive.png`.

**Belum diverifikasi di browser**
- Alur memancing lengkap dengan tangkapan (gigitan sampai kartu hasil) pada siang dan malam, di desktop maupun sentuh.
- Panel DEV di dalam game sebagai admin (teleport lewat tombol). Endpoint-nya sudah teruji lewat API.
- Joystick pada layar sentuh.

Tes balance (sebelum revisi): 300 seed, bot pegang-tegangan, joran Bambu Sederhana, cacing, Empang: Mujair, Lele, Nila, Gurami 266/266 tertangkap; Mas Koki 213 tertangkap, 45 line_broken, 8 escaped.

## Next Tasks

1. Verifikasi browser alur memancing penuh (rumah → Ojek → perjalanan → lempar → tarik → pulang) di desktop dan sentuh.
2. Verifikasi panel DEV di dalam game untuk admin, dan Player Mode untuk akun PLAYER setelah login.
3. Pastikan joystick dan tombol interaksi nyaman di layar kecil.
4. Pindahkan `sessionCookie`/`parseCookie` ke `src/server/http/cookies.ts` (rapikan, opsional).
5. Tinjau `npm audit` dan pecah bundle (dynamic import).
6. Buka lokasi kedua (Danau Tenang) dengan scene visual sendiri dan balance.

### Hadiah turnamen server (tahap 2)
- Tabel `tournament_rewards` (terpisah dari grant ikan). Hadiah 500/350/150 untuk peringkat 1–3, hanya jika room minimal 5 pemain.
- Batas 3 hadiah per akun per hari (WIB, UTC+7). Hadiah dibuat saat room berakhir, idempoten per room dan akun.
- Klaim lewat `POST /api/me/tournament-rewards/claim`, atomik (`claimed_at`), satu kali per hadiah.
- Belum: daftar ikan dev turnamen, tebaran admin, layar turnamen UI yang tersambung server, panel admin laptop, biaya 1000 coin (menunggu saldo server).

### Turnamen tersambung ke server (tahap 3)
- Daftar ikan turnamen dev di `src/shared/tournamentFish.ts` (5 jenis, jatah per jenis, ikan langka hanya dari tebaran). Titik tebar: 6 titik tetap. Maks 12 tebaran per turnamen.
- Admin: `POST /api/admin/tournament-rooms/:id/seeds` (`fishId`, `spotId`). Dicatat di audit log. Setiap tebaran dan perubahan status diumumkan lewat `tournament_announcements`.
- `TournamentModal.tsx` memakai API asli: buat, gabung dengan kode, ruang tunggu, layar main (sinkron tiap 3 detik, hitung mundur), tebar (admin), hasil akhir. Kode room disimpan di localStorage (`fishingKampung:turnamen:kode`) agar bisa masuk lagi setelah putus.
- Hadiah diklaim sekali di layar hasil dan menambah saldo lokal lewat `addLedger` tipe `coin_adjust`.
- Belum: ikan turnamen belum muncul di scene memancing (tebaran baru tercatat di server dan UI); aturan "ikan turnamen tidak bisa dijual" belum dijaga di sisi klien; panel admin khusus laptop belum ada; biaya 1000 coin ditunda.

### Ikan turnamen di memancing (tahap 4)
- Pool: `src/game/tournament/tournamentPool.ts`. Saat room aktif dan lokasinya sama, ikan biasa turnamen (Sepat Emas, Tambakan) ikut muncul acak. Ikan langka (Patin, Arwana, Toman) hanya masuk pool jika masih ada tebaran admin yang belum tertangkap.
- Pool dipasang lewat `FishingSession.setTournamentFish`, dimuat ulang tiap 5 detik (`src/ui/useTournamentFishing.ts`). Tangkapan langka mengklaim satu tebaran di server (`POST /api/tournament-rooms/:id/seeds/claim`, pertama yang sampai yang dapat).
- Telemetri menerima ID `tf_*` dengan rentang berat dari daftar turnamen. Skor room memakai telemetri yang sama.
- Ikan turnamen tidak bisa dijual: `sellFish` melewatinya, dan checkbox di tas dinonaktifkan. Ikan biasa dalam pilihan yang sama tetap terjual.
- Pencarian nama memakai `findAnySpecies` (katalog biasa dulu, lalu ikan turnamen).
- Batasan: penentuan gigitan masih di klien (sama seperti telemetri); server belum memutuskan ikan. Titik tebar tersimpan dan tampil di daftar, tetapi belum dirender di peta. Tebaran langka diambil dari pool, bukan dari titik di peta.

### Deploy Vercel (status: frontend live, API belum terverifikasi)
- Project Vercel: `fishingkampung` (nama harus huruf kecil; FishingKampung ditulis lowercase). Terhubung ke repo `Tenoriss/Ikan-Ngambek`. Deploy production dari branch `arena/be999a90-ikan-ngambek` (commit `845c145`), URL `https://fishingkampung.vercel.app`.
- Database: proyek Supabase `fishingkampung` (ref `hknsqifluyatoudnuoji`, region Singapura, plan free). Koneksi lewat pooler `aws-0-ap-southeast-1.pooler.supabase.com:5432`, driver `pg`. Skema dibuat otomatis saat fungsi pertama dipanggil.
- Env Vercel: `DATABASE_URL` (sensitive), `COOKIE_SECURE=1`.
- Fungsi serverless: `api/[...path].ts` melayani seluruh `/api/*`. Frontend statis dari `dist/`. Rewrite SPA di `vercel.json`.
- Lokal tetap PGlite (`.data/pgdata`) jika `DATABASE_URL` tidak diatur.
- Proyek Supabase lama `tententimur@gmail.com's Project` (ref `jwwxbxhssvmtnuwvtfat`) dijeda atas izin pengguna untuk memberi ruang proyek free. Pulihkan dari dashboard Supabase bila dibutuhkan.
- Belum terverifikasi: panggilan API dari perangkat (fetch dari sandbox gagal). Cek log fungsi di dashboard Vercel saat pertama dipakai.
- Keamanan: password DB sempat tercantum di riwayat percakapan. Ganti password di Supabase dan perbarui `DATABASE_URL` di Vercel.
- Admin: daftar akun lewat aplikasi, lalu jadikan ADMIN lewat SQL (`UPDATE accounts SET role='ADMIN' WHERE username=...`) atau `npm run admin:promote` dengan `DATABASE_URL`.

## Landscape di HP
- Saran putar HP berupa banner kecil di atas (hanya layar sentuh potret), bisa ditutup, tidak memblokir landing atau permainan.
- `public/manifest.webmanifest` memakai `orientation: landscape`; browser Android mencoba mengunci landscape pada sentuhan pertama. iOS mengabaikan kunci orientasi.

## Deploy Vercel
- SSO Protection pada proyek `fishingkampung` aktif (`all_except_custom_domains`), sehingga pemain di luar tim tidak bisa membuka API. Nonaktifkan lewat dashboard Vercel: Project Settings → Deployment Protection. Connector Vercel tidak mengekspos pengaturan ini.
