# Audio (fishingKampung)

Letakkan file MP3 pemilik di folder berikut. Nama file wajib sama seperti di bawah. File yang belum ada dilewati diam-diam (tidak ada error).

## Struktur

| Kategori | Folder / nama file | Dipakai di |
|---|---|---|
| Musik latar | `music/empang.mp3` | (`MUSIC`, belum dipanggil) |
| Ambience lokasi (loop) | `ambience/empang.mp3` | Scene memancing empang (`PondView`) |
| Ambience lokasi (loop) | `ambience/danau_tenang.mp3`, `sungai_deras.mp3`, `rawa.mp3`, `waduk_dalam.mp3`, `laut.mp3` | Saat lokasi itu aktif (belum dipasang) |
| UI | `sfx/ui_click.mp3`, `sfx/error.mp3`, `sfx/coin.mp3` | Tombol, toko, inventaris |
| Memancing | `sfx/cast.mp3`, `sfx/splash.mp3`, `sfx/bite.mp3`, `sfx/reel.mp3`, `sfx/line_snap.mp3` | Lempar, air, gigitan, reel, senar putus |
| Tangkapan | `sfx/catch.mp3`, `sfx/rare_catch.mp3` | Ikan tertangkap |

## Volume

- Musik dan ambience memakai `musicVolume`. Ambience sekitar 60% dari musik.
- Efek (`sfx`) memakai `sfxVolume`. Keduanya diatur di Pengaturan dan disimpan di kunci `ikan-ngambek:audio:v1` (kunci tidak diganti).

## Catatan

- Kode memakai jalur `sfx/` dan `music/` yang sudah ada. Folder `ambience/` baru.
- Audio dari luar tidak ditambahkan tanpa izin pemilik.
