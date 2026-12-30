import type { Application } from 'pixi.js';

/**
 * Melepas app yang dibongkar SEBELUM selesai init (misal efek StrictMode di dev, atau pindah scene
 * saat init masih berjalan). `app.destroy()` memicu GlobalResourceRegistry.release() milik Pixi,
 * yang juga mengosongkan pool batch global. Jika app lain masih hidup, batch-nya rusak dan frame
 * berhenti dengan "Cannot read properties of null (reading 'clear')". Di sini kita hanya melepas
 * WebGL context tanpa menyentuh pool Pixi.
 */
export function releaseDetachedApp(app: Application): void {
  const canvas = app.canvas;
  const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
}
