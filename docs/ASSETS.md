# Pipeline aset

Phase 1 memakai placeholder prosedural (bentuk dasar yang digambar kode). Tujuannya: penggantian ke sprite final tidak mengubah logika.

## Struktur yang direncanakan

```
public/
  audio/
    sfx/        efek suara (MP3): ui_click, cast, splash, bite, reel, line_snap, catch, rare_catch, coin, error
    music/      musik latar per lokasi (empang, …)
  art/          (akan dibuat) characters/, fish/, locations/, environment/, equipment/, ui/, effects/
```

## Yang sudah prosedural

| Aset | Lokasi kode | Catatan |
| --- | --- | --- |
| Ikan (akuarium, tangkapan, ikan berenang) | `src/game/render/drawFish.ts` | Satu fungsi, warna dari `bodyColor`/`finColor` pada data ikan. |
| Karakter (lapisan kaki, badan, kepala, topi, lengan, joran) | `src/game/render/drawCharacter.ts` | Lapisan terpisah untuk kosmetik Phase 3. |
| Maskot (ikan ngambek) | `src/ui/Mascot.tsx` | SVG inline, bekerja offline. |
| Latar Empang, air, dermaga | `src/game/render/PondScene.ts` | Tema per lokasi di `themes.ts`. |

## Mengganti placeholder

1. Tambahkan file sprite ke `public/art/...`.
2. Ganti pemanggilan fungsi gambar di renderer dengan `Sprite`/`AnimatedSprite` yang memuat aset tersebut. Ukuran dan titik jangkar tetap (kaki karakter di 0,0; ikan menghadap kanan di 0,0).
3. Jangan mengubah data gameplay (`config/`) saat mengganti visual.

## Audio

`src/audio/audioManager.ts` memanggil path `sfx/*` dan `music/*` di bawah `/audio/`. File yang tidak ada diabaikan diam-diam. Pemilik proyek menyediakan audio sendiri. Jangan menambahkan audio berhak cipta tanpa izin.
