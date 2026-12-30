// Fungsi serverless Vercel untuk seluruh /api/*. Logika ada di src/server/vercel.ts,
// dibundel ke server-dist/handler.mjs saat build (lihat package.json: build:api).
export { default } from '../server-dist/handler.mjs';
