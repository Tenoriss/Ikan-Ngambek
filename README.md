# Ikan Ngambek

> *"Santai mancingnya, ngambek ikannya!"*

Game memancing 2D (mobile-first, desktop didukung). Bahasa utama: Indonesia.

Status: **Phase 1 — Core Gameplay** (berjalan lokal, tanpa server). Lihat [CATATAN.md](CATATAN.md) untuk status lengkap.

## Menjalankan

Prasyarat: Node.js 22+ dan npm.

```bash
npm install
npm run dev        # http://localhost:5173 (dapat diakses dari jaringan lokal)
```

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan Vite |
| `npm run build` | Type-check (`tsc -b`) lalu build produksi ke `dist/` |
| `npm run preview` | Menjalankan hasil build |
| `npm run typecheck` | Type-check saja |
| `npm test` | Unit & integrasi test (Vitest) |

## Cara bermain (Phase 1)

1. Masukkan nama pemancing (3–16 karakter: huruf, angka, `_`).
2. Di Empang, **tahan LEMPAR** lalu **lepas saat jarum di zona emas** untuk lemparan sempurna.
3. Tunggu bobber bergerak. Saat ada ikan menyambar, tekan **TARIK!** dalam waktu singkat.
4. Saat ikan terkait, **tahan ULUR** untuk menarik dan **lepas** untuk mengendurkan. Jaga jarum tegangan di zona hijau; jika terlalu kencang senar putus, jika terlalu lama longgar ikan kabur.
5. Ikan tertangkap masuk ke **Tas** (kapasitas 20). Jual ikan untuk Coins (batas 60 Coins/hari, reset 00:00 WIB).
6. **Fishdex** mencatat spesies yang ditemukan. Penemuan pertama memberi bonus Coins sekali per spesies.
7. **Toko** menjual umpan. **Gali cacing** gratis setiap 30 detik.
8. Keyboard: tombol **Spasi** = tahan/lepas (sama seperti tombol aksi).

Data disimpan di `localStorage` perangkat (lihat `src/game/state/storage.ts`).

## Struktur singkat

```
src/
  game/            Logika murni (tanpa React / Pixi)
    config/        Data: ikan, lokasi, rarity, joran, umpan, ekonomi
    core/          RNG berbasis seed
    fishing/       Mesin memancing, roller tangkapan, session (menghubungkan ke state)
    state/         State pemain, ekonomi, penyimpanan, validasi
    render/        Scene PixiJS, sprite prosedural, tema lokasi
    gameController.ts  Jembatan input/loop ↔ session ↔ UI
  ui/              Komponen React (HUD, modal, tombol aksi, meter)
  audio/           Audio manager (placeholder; file audio disediakan pemilik)
docs/              Arsitektur, aset, UI
public/audio/      Lokasi placeholder file audio
```

Dokumen lebih lengkap:

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): arsitektur modul, aliran data, keputusan teknis.
- [docs/ASSETS.md](docs/ASSETS.md): pipeline aset dan penggantian placeholder.
- [docs/UI.md](docs/UI.md): orientasi, layout mobile/desktop, aturan input.
- [CATATAN.md](CATATAN.md): catatan pengembangan utama.

## Konfigurasi

Nilai game (harga, rarity, probabilitas, stamina, batas jual) ada di `src/game/config/`. Tidak ada rahasia atau kredensial di repository. Lihat `.env.example` untuk variabel lingkungan yang akan dipakai pada fase server.

## Keamanan dan deployment

Phase 1 tidak memiliki server. Semua hasil tangkapan dan ekonomi saat ini dihitung di klien dan **belum tervalidasi server**. Ini akan dipindahkan ke backend pada Phase 2 (lihat CATATAN.md). Tidak ada deployment publik.
