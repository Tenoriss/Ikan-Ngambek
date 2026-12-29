// Konfigurasi ekonomi awal. Semua nilai dapat diubah melalui konfigurasi.
export const ECONOMY = {
  startingCoins: 100,
  startingStamina: 100,
  maxStamina: 100,
  staminaRegenPerSecond: 1 / 3,
  /** Stamina yang terkuras per detik saat berjalan di rumah. Lebih besar dari regen, jadi bisa habis. */
  walkStaminaPerSecond: 1,
  /** Maksimal Coins per hari dari aktivitas penjualan ikan. */
  dailySellCap: 60,
  /** Reset harian mengikuti WIB (Asia/Jakarta). */
  dailyResetTimeZone: 'Asia/Jakarta',
  /** Reward kecil untuk rekor berat pribadi baru (per species). */
  personalRecordReward: 10,
  inventoryCapacityFish: 20,
} as const;
