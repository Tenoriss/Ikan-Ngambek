// Menjalankan backend API dan klien Vite sekaligus untuk pengembangan lokal.
// Keluar bersama-sama jika salah satu berhenti.
import { spawn } from 'node:child_process';

const children = [
  spawn('npx', ['tsx', 'src/server/index.ts'], { stdio: 'inherit', env: { ...process.env, PORT: process.env.PORT ?? '8787' } }),
  spawn('npx', ['vite', '--host', '0.0.0.0', '--port', '5173'], { stdio: 'inherit' }),
];

const stop = () => children.forEach((c) => c.kill('SIGTERM'));
for (const c of children) c.on('exit', (code) => {
  stop();
  process.exit(code ?? 0);
});
process.on('SIGINT', () => {
  stop();
  process.exit(0);
});
