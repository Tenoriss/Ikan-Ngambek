# fishingKampung

> Nama game: **fishingKampung**. Repositori GitHub masih `Ikan-Ngambek`. Kunci penyimpanan lokal lama tetap, agar progres pemain tidak hilang.

> *"Santai mancingnya, ngambek ikannya!"*

Game memancing 2D (mobile-first, desktop didukung). Bahasa utama: Indonesia.

Status: **Phase 1 — revisi hub-and-spoke + Admin Mode awal** (berjalan lokal dengan backend Node dan PostgreSQL via PGlite). Lihat [CATATAN.md](CATATAN.md) untuk status lengkap.

## Alur bermain

0. Buka game: **halaman landing** (hero, fitur, tombol **MULAI BERMAIN**). Lalu masuk atau daftar dengan akun.
1. Setelah masuk, kamu selalu di **rumah pemain** (tidak pernah langsung ke arena memancing).
2. Jalan-jalan di sekitar rumah: joystick virtual (mobile) atau WASD / panah (desktop). Kamera mengikuti karakter.
3. Dekati **Bang Ojek** (pengemudi Ojek Pancing) lalu tekan tombol interaksi (atau E / Enter di desktop).
4. Pilih lokasi tujuan di menu Ojek. Setiap lokasi punya preview, deskripsi, karakteristik, ikan, rarity, fasilitas, dan harga jual.
5. Perjalanan **gratis**; animasi motor berjalan, lalu kamu tiba di lokasi dan bisa memancing.
6. Di lokasi memancing: lempar, tunggu gigitan, tarik (reeling), dan lihat hasil. Tombol **Pulang** membawa kembali ke rumah lewat Ojek.

### Siang dan malam

- Stamina terkuras saat berjalan dan memancing. Saat habis, pulang dan **tidur di kasur** (menu rumah) untuk memulihkan stamina penuh dan kembali ke siang.
- Di menu Ojek, pilih **Siang** atau **Malam** saat berangkat. Malam mengubah seluruh suasana: layar gelap, senter di perahu.
- Ikan malam tampil sebagai **"Unknown"** dan dianggap berbahaya. Ikan biasa tetap bisa didapat seperti siang.
- Tidur: masuk rumah (E di pintu), pilih **Tidur sampai pagi** atau **Tidur sebentar sampai malam**. Stamina naik bertahap, dan kamu bisa **bangun kapan saja** lewat "Bangun sekarang".
- Malam menampilkan bulan dan bintang di rumah dan empang.
- Efek displacement (distorsi peta noise yang bergerak pelan) dipakai di rumah dan empang: air lebih kuat, seluruh scene lembut. Dimatikan jika sistem meminta gerakan dikurangi.
- **Set dressing dan visual lanjutan (2D)**: kayu bakar, pot, tong, kotak, dan batu; vegetasi instanced; god rays; asap cerobong; color grading per waktu. Semua pendekatan 2D yang ringan.
- **Font**: Nunito untuk teks biasa, Baloo 2 untuk judul dan tombol (paket `@fontsource`, offline).
- **Tekstur alam**: pohon, semak, rumput, dan gunung punya detail bintik, guratan, dan helai rumput. Cahaya tepi dari matahari (siang) atau bulan (malam) di pohon dan gunung. Ringan.
- **Efek permukaan 2D**: caustics di air, kilau fresnel bulan atau matahari, bayangan lembut di bawah perahu dan bangunan, refraksi ikan di bawah air, kilap kayu perahu, dan pantulan cahaya lampu (GI sederhana). Semua tekstur dibuat sekali agar ringan. Ini pendekatan 2D untuk ide PBR, GI, dan fresnel, bukan perhitungan fisik.
- **Subsurface scattering** (versi 2D murah): ikan dan karakter punya tepi cahaya hangat di siang dan dingin di malam, seolah cahaya menembus bagian tipis.
- Tekstur **roughness** (grain halus) di rumah dan empang. Dibuat sekali dan tidak membebani frame.

Saat ini hanya **Empang** yang tersedia. Lima lokasi lain (Danau Tenang, Sungai Deras, Rawa, Waduk Dalam, Laut) sudah punya data dan struktur pemilihan, tetapi ditandai "Belum tersedia".

## Admin Mode

Dashboard admin ada di `/admin` dan terpisah dari game, tetapi memakai backend dan database yang sama.

- Role **hanya** ditentukan server dari kolom `accounts.role`. Username, query parameter, localStorage, dan data frontend tidak memberi akses.
- Pemain biasa (PLAYER) yang membuka `/admin` melihat "Akses ditolak", dan endpoint admin menjawab 403.
- Admin dibuat lewat CLI, dengan **server dihentikan dulu**:

```bash
# 1. hentikan server (Ctrl+C pada `npm run dev`)
npm run admin:promote -- <username> ADMIN
npm run dev
```

- Sisi game untuk ADMIN: panel **Karakter DEV** (teleport, room-hop, spawn grant, monitor). Hanya tampil untuk ADMIN. Semua aksi divalidasi server dan dicatat di Audit Logs.
- Dashboard: Overview, Player, Fish, Location, Economy, Tournament, Room, Event, Audit Logs, System Settings.

## Menjalankan

Prasyarat: Node.js 22+ dan npm.

```bash
npm install
npm run dev        # API di :8787, game + admin di http://localhost:5173
```

`npm run dev` menjalankan server API (`scripts/dev.mjs`) dan Vite bersamaan. Vite memproxy `/api` ke server. Data lokal disimpan di `.data/` (di-gitignore).

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server API + Vite (game dan admin) |
| `npm run dev:client` | Vite saja |
| `npm run server` | Server API saja |
| `npm run admin:promote -- <user> ADMIN` | Promosi role (server harus berhenti) |
| `npm run build` | Type-check lalu build produksi ke `dist/` |
| `npm run preview` | Menjalankan hasil build |
| `npm run typecheck` | Type-check saja |
| `npm test` | Unit & integrasi test (Vitest) |

Variabel lingkungan (opsional): `PORT`, `IKAN_DB_PATH`, `IKAN_DIST_DIR`, `COOKIE_SECURE`, `IKAN_API_TARGET`. Lihat `src/server/config.ts`. Tidak ada kredensial di kode.

## Kontrol

| Aksi | Mobile | Desktop |
| --- | --- | --- |
| Jalan (rumah) | Joystick kiri-bawah | WASD / panah |
| Interaksi (Ojek, rumah, toko) | Tombol besar kanan-bawah | E / Enter |
| Lempar / tarik / tunggu | Tombol aksi besar | Spasi (tahan dan lepas, sesuai tombol aksi) |

## Struktur kode (ringkas)

- `src/game/` — logika murni tanpa React: konfigurasi (`config/`), memancing (`fishing/`), dunia rumah (`world/`), input (`input/`), state & penyimpanan (`state/`), render PixiJS (`render/`).
- `src/ui/` — komponen React untuk game: `GameShell`, `HomeView`, `FishingView`, `TravelMenu`, `TravelTransition`, `DevPanel`, `AuthScreen`, dll.
- `src/admin/` — dashboard admin (`AdminRoot`, `AdminShell`, `pages/`).
- `src/server/` — backend: `http/` (router, validasi, error), `routes/` (auth, player, admin, dev), `services/` (per domain), `auth/` (password, sesi, rate limit), `db/` (PGlite, skema), `cli/promote.ts`.
- `src/shared/contracts.ts` — kontrak tipe dan konstanta yang dipakai klien dan server.
- Dokumentasi tambahan: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/UI.md](docs/UI.md), [docs/ASSETS.md](docs/ASSETS.md).
