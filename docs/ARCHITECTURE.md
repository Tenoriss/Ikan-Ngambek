# Arsitektur

Dokumen ini menjelaskan pembagian modul fishingKampung dan alasan teknisnya. Ringkasan keputusan ada di `CATATAN.md` bagian *Technical Decisions*.

## Prinsip

- **Logika game murni dan dapat diuji.** `src/game/**` tidak mengimpor React atau PixiJS (kecuali `render/`).
- **Server otoritatif (rencana).** Pada Phase 1 logika berjalan di klien. Modul logika diatur agar bisa dipindahkan ke server Node.js (Colyseus/REST) tanpa menulis ulang: `FishingMachine`, `rollCatch`, `applyCatch`, `sellFish`, `buyBait`, `claimFreeWorms`.
- **Klien hanya mengirim input dan menampilkan hasil.** Scene Pixi membaca state mesin dan tidak mengubah state pemain.
- **Konfigurasi terpusat.** Data ikan, lokasi, rarity, joran, umpan, dan ekonomi berada di `src/game/config/`.

## Lapisan

```
 React UI (src/ui)                 PixiJS scene (src/game/render)
   │  press/release, aksi toko       │  baca FishingMachine, event splash/tangkapan
   ▼                                 ▲
 GameController (gameController.ts) ──┘  tick(dt) dari frame Pixi
   │
   ▼
 FishingSession (fishing/fishingSession.ts)   ← commit stamina, umpan, hasil ke state
   │                 │
   ▼                 ▼
 FishingMachine   GameStore (state/gameStore.ts) ── saveState ──► localStorage
 (fishing/…)      PlayerState (state/playerState.ts): pure reducers
```

### Mesin memancing (`fishing/fishingMachine.ts`)

Fase: `idle → casting → waiting → bite → reeling → caught | escaped | line_broken`.

- **Casting:** power meter berosilasi (0–1). Lepas di zona 0.42–0.58 = *perfect* (menunggu lebih singkat, peluang gigitan lebih tinggi). Di bawah 0.15 kail nyangkut di pinggir (tidak ada biaya).
- **Waiting:** waktu gigit diambil dari konfigurasi lokasi, dibagi efektivitas umpan. Ada peluang ikan tidak menyambar sama sekali.
- **Bite:** jendela 1,6 detik untuk menekan TARIK.
- **Reeling:** tegangan (0–100) naik saat tahan ULUR dan turun saat lepas. Ikan menarik dengan gelombang halus dan lonjakan (*burst*) yang dipengaruhi `resistance` dan `difficulty`. Jika tegangan melewati batas joran, senar putus. Jika tegangan terlalu rendah terlalu lama (senar kendor) atau meter kabur penuh, ikan lepas. Progres naik hanya di zona aman.

### Session (`fishing/fishingSession.ts`)

Satu-satunya tempat yang mengubah state pemain karena memancing:

- Stamina dan umpan **dikomit saat kail masuk air** (lemparan gagal ke pinggir tidak memakai apa pun).
- Tangkapan diproses sekali (`applyCatch` menolak `tripId` duplikat).
- Ikan yang tidak tersimpan (ember penuh) tetap tercatat di Fishdex, dan pemain diberi notifikasi.

### State pemain (`state/playerState.ts`)

Fungsi murni yang mengembalikan state baru:

- `applyCatch`: tangkapan, penemuan pertama (sekali per spesies), rekor pribadi, keausan joran, kapasitas ember.
- `sellFish`: batas jual harian 60 Coins per hari WIB (`dayKey.ts`, zona `Asia/Jakarta`). Ikan yang dijual selalu dihapus dari ember, jadi batas tidak bisa diakali dengan menjual ulang.
- `regenStamina`, `spendStamina`, `claimFreeWorms` (cooldown 30 detik), `buyBait`.
- `ledger`: catatan transaksi koin (dibatasi 200 entri terakhir).

### Renderer (`render/PondScene.ts`)

- PixiJS v8. Semua visual prosedural (`drawFish`, `drawCharacter`) berlapis, sehingga aset final dapat menggantikan bagian tertentu.
- Tema per lokasi (`themes.ts`). Hanya Empang yang saat ini didefinisikan.
- Scene tidak menyimpan keputusan gameplay. Ia hanya menggambar posisi bobber, tegangan, dan efek yang dipicu event.

### UI React (`src/ui`)

- `useSyncExternalStore` untuk state pemain dan snapshot controller. Tidak ada state game di React yang dapat menyimpang dari store.
- Meter tarikan dan lemparan diperbarui via `requestAnimationFrame` (DOM kecil, bukan re-render seluruh layar).

## Penyimpanan

- Phase 1: `localStorage` dengan kunci `ikan-ngambek:save:v1` (versi skema di `STATE_VERSION`). Save yang rusak diabaikan (tidak ditimpa diam-diam).
- Phase 2: PostgreSQL (Supabase dapat dipakai sebagai host) melalui backend Node.js. Skema dan migrasi akan didokumentasikan di `docs/DATABASE.md` saat dibuat.

## Rencana fase berikutnya

Lihat `CATATAN.md` → *Pending* dan *Next Tasks*.
