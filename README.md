# Ikan Ngambek

> *"Santai mancingnya, ngambek ikannya!"*

Game memancing 2D (mobile-first, desktop didukung). Bahasa utama: Indonesia.

Status: **Phase 1 — Core Gameplay, revisi hub-and-spoke** (berjalan lokal, tanpa server). Lihat [CATATAN.md](CATATAN.md) untuk status lengkap.

## Alur bermain

1. Game selalu dibuka di **rumah pemain** (tidak pernah langsung ke arena memancing).
2. Jalan-jalan di sekitar rumah: joystick virtual (mobile) atau WASD / panah (desktop). Kamera mengikuti karakter.
3. Dekati **Bang Ojek** (pengemudi Ojek Pancing) lalu tekan tombol interaksi (atau E / Enter di desktop).
4. Pilih lokasi tujuan di menu Ojek. Setiap lokasi punya preview, deskripsi, karakteristik, ikan, rarity, fasilitas, dan harga jual.
5. Perjalanan **gratis**; animasi motor berjalan, lalu kamu tiba di lokasi dan bisa memancing.
6. Di lokasi memancing: lempar, tunggu gigitan, tarik (reeling), dan lihat hasil. Tombol **Pulang** membawa kembali ke rumah lewat Ojek.

Saat ini hanya **Empang** yang tersedia. Lima lokasi lain (Danau Tenang, Sungai Deras, Rawa, Waduk Dalam, Laut) sudah punya data dan struktur pemilihan, tetapi ditandai "Belum tersedia".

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

## Kontrol

| Aksi | Mobile | Desktop |
| --- | --- | --- |
| Jalan (rumah) | Joystick kiri-bawah | WASD / panah |
| Interaksi (Ojek, rumah, toko) | Tombol besar kanan-bawah | E / Enter |
| Lempar / tarik / tunggu | Tombol aksi besar | Spasi (tahan dan lepas, sesuai tombol aksi) |

## Struktur kode (ringkas)

- `src/game/` — logika murni tanpa React: konfigurasi (`config/`), memancing (`fishing/`), dunia rumah (`world/`), input (`input/`), state & penyimpanan (`state/`), render PixiJS (`render/`).
- `src/ui/` — komponen React: `GameShell` (alur rumah/memancing/perjalanan), `HomeView`, `FishingView`, `TravelMenu`, `TravelTransition`, dll.
- Dokumentasi tambahan: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/UI.md](docs/UI.md), [docs/ASSETS.md](docs/ASSETS.md).
