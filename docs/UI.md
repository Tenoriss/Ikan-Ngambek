# UI dan pengalaman bermain

## Orientasi

- **Utama: potret (portrait) mobile.** Scene memancing berada di seluruh layar, HUD dan tombol aksi berada di atas dan bawah.
- **Desktop/laptop:** layout menyamping di lebar ≥ 900 px (menu di kiri, tombol aksi di kanan bawah). Tombol **Spasi** tersedia sebagai pengganti sentuhan.

## Aturan input

| Fase | Pointer / sentuh | Spasi |
| --- | --- | --- |
| Idle | Tahan **LEMPAR**, lepas untuk melempar | tahan / lepas |
| Casting | Lepas di zona emas | lepas |
| Bite | Tekan **TARIK!** | tekan |
| Reeling | Tahan **ULUR**, lepas untuk mengendurkan | tahan / lepas |

Tombol aksi memakai `touch-action: none` dan menangani `pointercancel`/`lostpointercapture` agar input tidak macet.

## Zona aman

- Tombol aksi minimal 118 px (mobile), jauh di atas batas 44 px.
- HUD tidak menutupi area pendaratan kail (zona 56%–72% tinggi layar pada potret).
- Modal memakai `overlay` dengan tombol tutup dan tombol Escape.

## Feedback

- Splash dan riak saat lemparan mendarat (lemparan sempurna memberi lingkaran emas).
- Bobber naik-turun saat menunggu, tenggelam dan bergetar saat gigitan.
- Meter tegangan dengan zona aman, peringatan merah saat senar hampir putus, dan bar kabur.
- Tangkapan terbang keluar dari air; tangkapan langka (Epic+) memunculkan kilau.
