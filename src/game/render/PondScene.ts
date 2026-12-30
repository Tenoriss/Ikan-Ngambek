import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import type { FishingMachine } from '../fishing/fishingMachine';
import type { SessionEvent } from '../fishing/fishingSession';
import type { FishingPhase, LocationId, RarityId } from '../types';
import { RARITIES } from '../config/rarity';
import { FISH_SPECIES } from '../config/fish';
import { drawFish } from './drawFish';
import { drawCharacter, type CharacterPose } from './drawCharacter';
import { drawMoon, drawStars, seeded, starField, type Star } from './nightSky';
import { WaterDisplacement, prefersReducedMotion } from './waterDisplacement';
import { Roughness } from './roughness';
import { releaseDetachedApp } from './renderSafety';
import { configureHalo, mixTowards, scatterPalette, scatterTint } from './subsurface';
import { causticTexture, fresnelTexture, glowSprite, softShadow, specularStrip } from './surfaceFx';
import { barkLines, canopyRim, canopySpeckle, grassBlades, rimColor } from './surfaceDetail';
import { GodRays, drawGrade } from './atmosphere';
import { drawBarrel, drawCrate, drawRocks } from './sceneDressing';
import { glossEdge } from './materials';
import { PLAYER_PALETTE } from './drawCharacter';
import { themeFor, type LocationTheme } from './themes';

/**
 * PixiJS scene for the fishing area.
 * Read-only with respect to game state: it draws what the FishingMachine reports and
 * reacts to session events forwarded by the UI layer (handleEvent).
 */

interface Ripple { x: number; y: number; age: number; life: number; maxR: number; color: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: number; size: number }
interface CatchAnim { speciesId: string; rarity: RarityId; age: number; from: { x: number; y: number }; duration: number; color: number; fin: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function mixColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(lerp(ar, br, t)), g = Math.round(lerp(ag, bg, t)), bl = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | bl;
}

/** Character anchor positions in character space (feet at 0,0, before scaling). */
const ROD_TIP_IDLE = { x: 58, y: -92 };
/** Boat position: x as fraction of width, deck resting on the water at this fraction of height. */
const BOAT_X = 0.3;
const BOAT_WATER_Y = 0.6;

/** Refraksi: kekuatan distorsi untuk ikan di bawah permukaan. */
const REFRACTION = 4;

export class PondScene {
  private app: Application | null = null;
  private destroyed = false;
  private readonly theme: LocationTheme;
  private readonly water = new Graphics();
  private readonly waterStatic = new Graphics();
  private readonly waterDistort = new WaterDisplacement(9);
  /** Refraksi: ikan di bawah air sedikit terdistorsi. */
  private readonly refract = new WaterDisplacement(REFRACTION);
  /** Lapisan efek permukaan: caustics, fresnel, dan pantulan bulan atau matahari. */
  private readonly fxLayer = new Container();
  private readonly causticsSprite = new TilingSprite({ texture: causticTexture(), width: 1, height: 1 });
  private readonly fresnelBand = new Sprite(fresnelTexture());
  private readonly glint = glowSprite(1, 1, 0.2, 0xfff3c4);
  /** Lapisan bayangan dan GI di bawah perahu. */
  private readonly shadowLayer = new Container();
  private readonly boatShadow = softShadow(1, 1, 0.5);
  private readonly boatGi = glowSprite(1, 1, 0.14, 0xffd9a0);
  /** Pantulan cahaya lembut (GI 2D) dari air ke karakter di tepi dermaga. */
  private readonly charGi = glowSprite(1, 1, 0.14, 0xffd9a0);
  /** Tekstur kasar (ringan, statis). */
  private readonly rough = new Roughness(0.045);
  /** God rays dari matahari atau bulan, dan color grading di lapisan paling atas. */
  private readonly rays = new GodRays(4, 29);
  private readonly grade = new Graphics();
  private readonly swimmers = new Container();
  private readonly swimmerGfx: Graphics[] = [];
  private readonly dock = new Graphics();
  private readonly character = new Container();
  private readonly body = new Graphics();
  private readonly rod = new Graphics();
  private readonly line = new Graphics();
  private readonly bobberGfx = new Graphics();
  private readonly fx = new Graphics();
  private readonly catchGfx = new Graphics();
  private readonly hookedGfx = new Graphics();
  /** Subsurface scattering: halo tipis di belakang ikan dan karakter. */
  private readonly hookedHalo = new Graphics();
  private readonly swimmerHalos: Graphics[] = [];
  private readonly bodyHalo = new Graphics();
  private readonly haloRod = new Graphics();
  private readonly nightGfx = new Graphics();
  private readonly starGfx = new Graphics();
  private readonly starList: Star[] = starField(70, 0.4, 31);
  private readonly lightGfx = new Graphics();
  private night = false;
  private readonly backdrop = new Graphics();

  private time = 0;
  private w = 0;
  private h = 0;
  private ripples: Ripple[] = [];
  private particles: Particle[] = [];
  private catchAnim: CatchAnim | null = null;
  private ripplePulse = 0;
  private landingQuality = 'good';
  private landingTimer = 0;
  /** Bobber in screen coordinates. `active` = bobber is in use (flying, waiting, biting or reeling). */
  private bobber = { x: 0, y: 0, tx: 0, ty: 0, flight: 1, active: false, sink: 0, jitter: 0, dur: 0.8, arc: 90 };
  /** Hooked fish position while fighting (screen coords); null when no fish is on the line. */
  private hookedPos: { x: number; y: number } | null = null;
  /** 0–1, how strongly the fish is running away right now (eased to avoid snapping). */
  private runLevel = 0;
  /** Direction from rod to bobber, used for the fish's runs and escape swim. */
  private fightDir = { x: 1, y: 0 };
  /** Seconds since the fish left (escaped or line broke); -1 when not leaving. */
  private departAge = -1;
  private departSpeed = 0;
  private phase: FishingPhase = 'idle';
  /** Sampai waktu ini karakter memakai pose kemenangan (setelah ikan tertangkap). */
  private winUntil = 0;
  private frameListener: ((dt: number) => void) | undefined;

  /** Ilustrasi latar lokasi (public/assets/locations). Gagal dimuat = latar warna tema tetap dipakai. */
  private readonly art = new Sprite();
  private artReady = false;

  constructor(private readonly locationId: LocationId, private readonly getMachine: () => FishingMachine | null) {
    this.theme = themeFor(locationId);
  }

  async mount(container: HTMLElement): Promise<void> {
    const app = new Application();
    await app.init({
      resizeTo: container,
      backgroundColor: this.theme.skyBottom,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      preference: 'webgl',
    });
    if (this.destroyed) {
      // Jangan app.destroy(): itu mengosongkan pool batch global Pixi milik app yang masih hidup.
      releaseDetachedApp(app);
      return;
    }
    this.app = app;
    container.appendChild(app.canvas);
    app.canvas.style.touchAction = 'none';

    const stage = app.stage;
    configureHalo(this.bodyHalo, 0.3);
    configureHalo(this.hookedHalo, 0.35);
    this.character.addChild(this.bodyHalo, this.body, this.rod);
    for (let i = 0; i < this.theme.swimmers.length; i++) {
      const g = new Graphics();
      const halo = new Graphics();
      configureHalo(halo, 0.35);
      this.swimmerHalos.push(halo);
      this.swimmerGfx.push(g);
      this.swimmers.addChild(halo, g);
    }
    this.waterDistort.attach(stage);
    this.refract.attach(stage);
    const reduced = prefersReducedMotion();
    this.water.filters = reduced ? [] : [this.waterDistort.filter];
    this.swimmers.filters = reduced ? [] : [this.refract.filter];
    this.waterDistort.setEnabled(!reduced);
    this.refract.setEnabled(!reduced);
    this.fxLayer.addChild(this.causticsSprite, this.fresnelBand, this.glint);
    this.causticsSprite.blendMode = 'add';
    this.causticsSprite.alpha = 0.1;
    this.fresnelBand.alpha = 0.35;
    this.shadowLayer.addChild(this.boatShadow, this.boatGi, this.charGi);
    stage.addChild(this.art, this.backdrop, this.starGfx, this.waterStatic, this.water, this.swimmers, this.fxLayer, this.shadowLayer, this.hookedHalo, this.hookedGfx, this.dock, this.line, this.bobberGfx, this.character, this.nightGfx, this.lightGfx, this.fx, this.catchGfx, this.rays.g, this.grade);
    this.rough.attach(stage);

    app.ticker.add((ticker) => this.frame(ticker.deltaMS / 1000));
    this.relayout();
    app.renderer.on('resize', () => this.relayout());
    this.art.visible = false;
    // Memakai Image biasa (bukan Pixi Assets) agar pemuatan tidak menggantung; gagal = latar warna tetap.
    const img = new Image();
    img.onload = () => {
      if (this.destroyed || !this.app) return;
      this.art.texture = Texture.from(img);
      this.artReady = true;
      this.relayout();
    };
    img.onerror = () => console.warn('Latar lokasi tidak dimuat, pakai latar warna.');
    img.src = `/assets/locations/${this.locationId}.png`;
  }

  destroy(): void {
    this.destroyed = true;
    if (this.app) {
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }

  /** Called once per frame before drawing (the controller advances the simulation here). */
  setFrameListener(fn: ((dt: number) => void) | undefined): void {
    this.frameListener = fn;
  }

  /** Malam: lapisan gelap dan senter di perahu. Boleh dipanggil sebelum atau sesudah mount. */
  setNight(on: boolean): void {
    this.night = on;
    this.art.tint = on ? 0x5a6aa8 : 0xffffff;
    if (!this.app) return;
    this.relayout();
  }

  /** Receives session events from the UI layer and starts matching effects. */
  handleEvent(e: SessionEvent): void {
    if (!this.app) return;
    switch (e.type) {
      case 'cast_released': {
        this.landingQuality = e.landing;
        this.landingTimer = 0.6;
        break;
      }
      case 'bite': {
        const b = this.bobber;
        this.ripples.push({ x: b.x, y: b.y, age: 0, life: 0.9, maxR: 90, color: 0xfff1a8 });
        this.splash(b.x, b.y, 22, 0xfff1a8);
        break;
      }
      case 'hooked':
        this.splash(this.bobber.x, this.bobber.y, 26, 0xffffff);
        this.departAge = -1;
        this.runLevel = 0;
        break;
      case 'caught': {
        this.winUntil = this.time + 1.6;
        const species = FISH_SPECIES.find((f) => f.id === e.result.speciesId);
        this.catchAnim = {
          speciesId: e.result.speciesId,
          rarity: e.result.rarity,
          age: 0,
          from: { x: this.bobber.x, y: this.bobber.y },
          duration: 1.1,
          color: species?.bodyColor ?? 0xffffff,
          fin: species?.finColor ?? 0xffffff,
        };
        this.splash(this.bobber.x, this.bobber.y, 30, 0xffffff);
        if (e.result.rarity === 'epic' || e.result.rarity === 'legendary' || e.result.rarity === 'mythical') {
          for (let i = 0; i < 24; i++) this.sparkle(this.w * 0.5, this.h * 0.3, RARITIES[e.result.rarity].color);
        }
        break;
      }
      case 'failed': {
        const b = this.bobber;
        this.ripples.push({ x: b.x, y: b.y, age: 0, life: 0.8, maxR: 40, color: 0xbbbbbb });
        if (e.reason === 'line_broken' && this.hookedPos) {
          // Senar putus: percikan di pelampung, ikan kabur cepat ke bawah.
          this.splash(this.hookedPos.x, this.hookedPos.y, 14, 0xffffff);
          this.departAge = 0;
          this.departSpeed = 90;
        } else if (e.reason === 'escaped' && this.hookedPos) {
          // Ikan lepas: berenang menjauh dari joran lalu pudar.
          this.departAge = 0;
          this.departSpeed = 160;
        }
        break;
      }
      default:
        break;
    }
  }

  // ---- layout ---------------------------------------------------------------

  /** Scale factor from screen width: mobile portrait ≈0.75, desktop capped at 1.5. */
  private scale(): number {
    return clamp(this.w / 520, 0.7, 1.5);
  }

  private charPos(): { x: number; y: number } {
    // Duduk di perahu: lantai perahu (deck) mengikuti goyangan air.
    return { x: this.w * BOAT_X, y: this.boatDeckY() };
  }

  private rodTipScreen(): { x: number; y: number } {
    const s = this.scale();
    const p = this.charPos();
    return { x: p.x + ROD_TIP_IDLE.x * s, y: p.y + ROD_TIP_IDLE.y * s };
  }

  /** Where a cast with this power lands on the water. */
  private landingPoint(power: number): { x: number; y: number } {
    const d = clamp((power - 0.15) / 0.85, 0, 1);
    return { x: lerp(this.w * 0.36, this.w * 0.92, d), y: this.h * (0.56 + 0.16 * d) };
  }

  private relayout(): void {
    if (!this.app) return;
    this.w = this.app.screen.width;
    this.h = this.app.screen.height;
    this.drawBackdrop();
    this.layoutArt();
    this.rough.resize(this.w, this.h);
    const top = this.h * 0.52;
    this.causticsSprite.width = this.w;
    this.causticsSprite.height = this.h - top;
    this.causticsSprite.position.set(0, top);
    this.fresnelBand.position.set(0, top);
    this.fresnelBand.width = this.w;
    this.fresnelBand.height = this.h * 0.12;
    this.glint.anchor.set(0.5, 0);
    this.glint.position.set(this.w * 0.82, top);
    this.glint.width = this.w * 0.12;
    this.glint.height = this.h * 0.42;
  }

  /** Ilustrasi menutupi seluruh layar (cover). Saat malam diberi warna biru gelap. */
  private layoutArt(): void {
    const tex = this.art.texture;
    this.art.visible = this.artReady && tex.width > 0;
    this.backdrop.visible = !this.art.visible;
    if (!this.art.visible) return;
    const scale = Math.max(this.w / tex.width, this.h / tex.height);
    this.art.scale.set(scale);
    this.art.position.set((this.w - tex.width * scale) / 2, (this.h - tex.height * scale) / 2);
    this.art.tint = this.night ? 0x5a6aa8 : 0xffffff;
  }

  private drawBackdrop(): void {
    const { w, h, theme } = this;
    const g = this.backdrop;
    g.clear();
    const bands = 24;
    const skyTop = this.night ? 0x050b20 : theme.skyTop;
    const skyBottom = this.night ? 0x1c3566 : theme.skyBottom;
    for (let i = 0; i < bands; i++) {
      g.rect(0, (h * 0.42 * i) / bands, w, (h * 0.42) / bands + 1).fill(mixColor(skyTop, skyBottom, i / bands));
    }
    if (this.night) {
      drawMoon(g, w * 0.82, h * 0.13, Math.max(16, w * 0.05));
    } else {
      const sunR = Math.max(18, w * 0.07);
      g.circle(w * 0.82, h * 0.13, sunR * 1.6).fill({ color: theme.sunColor, alpha: 0.2 });
      g.circle(w * 0.82, h * 0.13, sunR).fill({ color: theme.sunColor, alpha: 0.9 });
    }
    g.poly([0, h * 0.36, w * 0.18, h * 0.22, w * 0.42, h * 0.34, w * 0.66, h * 0.2, w, h * 0.33, w, h * 0.52, 0, h * 0.52]).fill({ color: theme.bankDark, alpha: 0.55 });
    g.rect(0, h * 0.4, w, h * 0.12).fill(theme.bank);
    const s = this.scale();
    for (const [tx, ty, tr] of [[0.06, 0.26, 36], [0.2, 0.22, 44], [0.92, 0.3, 30]] as const) {
      g.rect(w * tx - 5 * s, h * ty + tr * 0.6 * s, 10 * s, h * 0.14).fill(0x7a4d2a);
      g.circle(w * tx, h * ty + tr * 0.1 * s, tr * s).fill(theme.treeLeaf);
      g.circle(w * tx - 12 * s, h * ty + tr * 0.4 * s, tr * 0.7 * s).fill(mixColor(theme.treeLeaf, 0x000000, 0.12));
      const rnd = seeded(Math.round(tx * 1000));
      barkLines(g, w * tx - 5 * s, h * ty + tr * 0.6 * s, h * ty + tr * 0.6 * s + h * 0.14, 10 * s, rnd, 3);
      canopySpeckle(g, w * tx, h * ty + tr * 0.1 * s, tr * s, rnd, 34);
      canopySpeckle(g, w * tx - 12 * s, h * ty + tr * 0.4 * s, tr * 0.7 * s, rnd, 16);
      const rim = rimColor(this.night);
      canopyRim(g, w * tx, h * ty + tr * 0.1 * s, tr * s, rim.color, rim.alpha);
    }
    // Helai rumput di tepi bank
    grassBlades(g, 0, w, h * 0.4, h * 0.52, seeded(19), Math.round(w / 3), [0x5f9a48, 0x9ad46a, 0x4d8a3a]);
    this.drawDockStatic();
  }

  /** Dock, chair and reeds are static apart from the reed sway, which is drawn each frame. */
  private drawDockStatic(): void {
    const { w, h, theme } = this;
    const g = this.waterStatic;
    g.clear();
    const s = this.scale();
    const top = h * 0.46;
    for (let x = 0; x < w * 0.5; x += 80 * s) g.rect(x + 6 * s, top + 4 * s, 8 * s, h * 0.1).fill(0x6b4a2b);
    g.roundRect(-10, top, w * 0.5, 16 * s, 4).fill(theme.dock);
    // Set dressing di dermaga: kotak dan tong di sisi kiri, batu di tepi.
    drawCrate(g, w * 0.07, top + 2 * s, s);
    drawCrate(g, w * 0.07 + 28 * s, top + 2 * s, 0.8 * s);
    drawBarrel(g, w * 0.2, top + 4 * s, s);
    drawRocks(g, w * 0.34, top + 6 * s, s);
    for (let x = 0; x < w * 0.5; x += 26 * s) g.rect(x, top + 2, 2, 12 * s).fill({ color: 0x6b4a2b, alpha: 0.6 });
  }

  // ---- frame ----------------------------------------------------------------

  private frame(dt: number): void {
    if (!this.app) return;
    this.time += dt;
    this.frameListener?.(dt);
    const machine = this.getMachine();
    this.phase = machine?.phase ?? 'idle';
    this.waterDistort.update(this.time, 9);
    this.refract.update(this.time, REFRACTION);
    // Caustics bergerak pelan di permukaan; kilau bulan atau matahari berkedip lembut.
    this.causticsSprite.tilePosition.set(this.time * 14, this.time * 9);
    this.glint.alpha = (this.night ? 0.2 : 0.14) + 0.05 * Math.sin(this.time * 1.3);
    this.glint.tint = this.night ? 0xcfe0ff : 0xfff3c4;
    // Bayangan perahu dan pantulan hangat (GI 2D) di air sekitarnya.
    const s = this.scale();
    const deck = this.boatDeckY();
    this.boatShadow.position.set(this.w * BOAT_X, deck + 22 * s);
    this.boatShadow.width = 200 * s;
    this.boatShadow.height = 22 * s;
    this.boatGi.position.set(this.w * BOAT_X, deck + 30 * s);
    this.boatGi.width = 320 * s;
    this.boatGi.height = 84 * s;
    this.boatGi.tint = scatterTint(this.night);
    this.boatGi.alpha = this.night ? 0.22 : 0.14;
    this.drawWater();
    this.drawSwimmers();
    this.drawDockDynamic();
    this.drawCharacterFrame(machine);
    this.drawNight();
    this.rays.draw(this.w * 0.82, this.h * 0.13, this.h, this.time, this.night);
    drawGrade(this.grade, this.w, this.h, this.night);
    if (this.night) drawStars(this.starGfx, this.starList, this.w, this.h, this.time, Math.max(0.8, this.scale()));
    else this.starGfx.clear();
    this.updateBobber(machine, dt);
    this.updateHooked(machine, dt);
    this.drawLine(machine);
    this.drawFx(dt);
    this.drawCatch(dt);
  }

  private drawWater(): void {
    const { w, h, theme } = this;
    const g = this.water;
    g.clear();
    const top = h * 0.52;
    g.rect(0, top, w, h - top).fill(theme.waterDeep);
    for (let i = 0; i < 9; i++) {
      const y = top + ((h - top) * i) / 9 + (((this.time * 6 + i * 13) % 14) * 0.2);
      g.rect(0, y, w, (h - top) / 18).fill({ color: theme.waterLight, alpha: 0.18 + 0.05 * (i % 2) });
    }
    const rows = 12;
    for (let r = 0; r < rows; r++) {
      const y = top + 10 + ((h - top - 20) * r) / rows;
      const amp = 2 + (r % 3);
      const phase = this.time * (1.2 + r * 0.07) + r;
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + phase) * amp);
      g.stroke({ width: 1.5, color: theme.waterLight, alpha: 0.5 });
    }
    const sc = this.scale();
    for (const [px, py] of [[0.5, 0.6], [0.7, 0.75], [0.4, 0.8]] as const) {
      const x = w * px + Math.sin(this.time * 0.3 + px * 9) * 6;
      const y = h * py + Math.cos(this.time * 0.25 + py * 7) * 3;
      g.circle(x, y, 13 * sc).fill({ color: theme.lilyPad });
      g.circle(x + 4 * sc, y - 2 * sc, 4 * sc).fill({ color: theme.waterFoam, alpha: 0.25 });
    }
    for (let x = 0; x < w; x += 12) {
      const y = top + Math.sin(x * 0.05 + this.time * 2) * 2 + 2;
      g.circle(x, y, 2.5).fill({ color: theme.waterFoam, alpha: 0.7 });
    }
  }

  private drawSwimmers(): void {
    const { w, h } = this;
    const s = this.scale();
    this.theme.swimmers.forEach((sw, i) => {
      const g = this.swimmerGfx[i];
      g.clear();
      const speed = 0.04 + i * 0.012;
      const t = (this.time * speed + i * 0.31) % 1;
      const dir = i % 2 === 0 ? 1 : -1;
      const x = dir > 0 ? lerp(-60, w + 60, t) : lerp(w + 60, -60, t);
      const y = h * (0.56 + i * 0.09) + Math.sin(this.time * 1.4 + i) * 6;
      g.position.set(x, y);
      g.scale.set(dir * 0.6 * s, 0.6 * s);
      drawFish(g, { body: sw.body, fin: sw.fin, tailPhase: this.time * 8 + i, alpha: 0.5, angry: i === 1 });
      const halo = this.swimmerHalos[i];
      const tint = scatterTint(this.night);
      halo.clear();
      halo.position.set(x, y);
      halo.scale.set(dir * 0.6 * s * 1.12, 0.6 * s * 1.12);
      drawFish(halo, { body: mixTowards(sw.body, tint, 0.5), fin: mixTowards(sw.fin, tint, 0.5), tailPhase: this.time * 8 + i, alpha: 1 });
    });
  }

  /** Night: dark tint over the scene and a lantern on the boat that lights the water in front. */
  private drawNight(): void {
    const g = this.nightGfx;
    const l = this.lightGfx;
    g.clear();
    l.clear();
    if (!this.night) return;
    const { w, h } = this;
    const s = this.scale();
    g.rect(0, 0, w, h).fill({ color: 0x0a1638, alpha: 0.35 });
    // Senter dipegang di depan perahu (titik tangan karakter).
    const pos = this.charPos();
    const lx = pos.x + 14 * s;
    const ly = pos.y - 52 * s + Math.sin(this.time * 2) * 1.5 * s;
    l.poly([lx, ly, lx + w * 0.55, ly - h * 0.06, lx + w * 0.55, ly + h * 0.26]).fill({ color: 0xfff1a8, alpha: 0.28 });
    l.circle(lx, ly, 22 * s).fill({ color: 0xfff1a8, alpha: 0.18 });
    l.circle(lx, ly, 5 * s).fill({ color: 0xffffff, alpha: 0.85 });
    l.blendMode = 'add';
  }

  /** Deck height of the boat (screen y); the character's feet sit on it. */
  private boatDeckY(): number {
    return this.h * BOAT_WATER_Y + Math.sin(this.time * 1.6) * 2 * this.scale();
  }

  /** Wooden rowboat floating in front of the dock. Drawn each frame with the bob. */
  private drawBoat(g: Graphics, s: number): void {
    const { w } = this;
    const cx = w * BOAT_X;
    const y = this.boatDeckY();
    // Bayangan air di bawah lambung
    g.ellipse(cx, y + 22 * s, 84 * s, 6 * s).fill({ color: this.theme.waterDeep, alpha: 0.5 });
    // Lambung
    g.poly([
      cx - 72 * s, y,
      cx + 72 * s, y,
      cx + 58 * s, y + 20 * s,
      cx - 58 * s, y + 20 * s,
    ]).fill(0x8a5a2e);
    // Garis merah di lambung (senada dengan kursi lama)
    g.rect(cx - 64 * s, y + 7 * s, 128 * s, 3 * s).fill(0xd64545);
    // Bibir lambung (dek)
    g.rect(cx - 74 * s, y - 3 * s, 148 * s, 4 * s).fill(0x6b4a2b);
    // Bangku melintang
    g.rect(cx - 26 * s, y - 6 * s, 52 * s, 4 * s).fill(0x6b4a2b);
  }

  /** Reeds sway and the bucket's water ripples; the rest of the dock is static. */
  private drawDockDynamic(): void {
    const { w, h, theme } = this;
    const g = this.dock;
    g.clear();
    const s = this.scale();
    const top = h * 0.46;
    // Perahu kayu: tempat duduk pemancing, mengapung dan bergoyang pelan.
    this.drawBoat(g, s);
    // Kilap kayu perahu (PBR 2D: roughness rendah = sorot tajam).
    specularStrip(g, this.w * BOAT_X - 70 * s, this.boatDeckY() - 1, 140 * s, 0.3);
    // Bucket
    g.roundRect(w * 0.44, top - 12 * s, 22 * s, 18 * s, 3).fill(0x3d7fd1);
    g.rect(w * 0.44 - 2, top - 14 * s, 26 * s, 3 * s).fill(0x2a5c99);
    glossEdge(g, 'metal', w * 0.44 + 2, top - 11 * s, 18 * s);
    // Reeds on the right bank
    for (let i = 0; i < 6; i++) {
      const sway = 3 * Math.sin(this.time + i) * s;
      const rx = w * (0.62 + i * 0.05);
      const ry = h * 0.5;
      g.moveTo(rx, ry).lineTo(rx + sway, ry - 36 * s).stroke({ width: 3 * s, color: theme.reed, cap: 'round' });
      g.circle(rx + sway, ry - 38 * s, 4 * s).fill(0x6b3f1f);
    }
  }

  private drawCharacterFrame(machine: FishingMachine | null): void {
    const s = this.scale();
    const pos = this.charPos();
    this.character.position.set(pos.x, pos.y);
    const gs = this.scale();
    this.charGi.position.set(pos.x, pos.y + 6 * gs);
    this.charGi.width = 110 * gs;
    this.charGi.height = 34 * gs;
    this.charGi.tint = scatterTint(this.night);
    this.charGi.alpha = this.night ? 0.2 : 0.14;
    this.character.scale.set(s);
    const phase = machine?.phase ?? 'idle';
    let pose: CharacterPose = 'idle';
    let tip = { ...ROD_TIP_IDLE };
    if (this.time < this.winUntil) {
      pose = 'win';
    } else if (phase === 'casting') {
      pose = 'casting';
      const p = machine?.castPower ?? 0;
      tip = { x: lerp(20, 80, p), y: lerp(-40, -110, p) };
    } else if (phase === 'waiting' || phase === 'bite') {
      pose = 'waiting';
      tip = { x: 84, y: -84 };
    } else if (phase === 'reeling') {
      pose = 'reeling';
      tip = { x: 84 + Math.sin(this.time * 9) * 2, y: -84 };
    }
    const state = { pose, time: this.time, rodTipX: tip.x, rodTipY: tip.y, sitting: true, showRod: pose !== 'win' };
    drawCharacter(this.body, this.rod, state);
    // Halo di belakang karakter: tepi hangat (siang) atau dingin (malam).
    this.bodyHalo.scale.set(1.06);
    drawCharacter(this.bodyHalo, this.haloRod, { ...state, palette: scatterPalette(PLAYER_PALETTE, scatterTint(this.night)) });
  }

  /** Bobber lifecycle: rides the rod tip while casting, flies to the landing spot, then follows the fight. */
  private updateBobber(machine: FishingMachine | null, dt: number): void {
    const b = this.bobber;
    const phase = this.phase;
    const tip = this.rodTipScreen();
    const g = this.bobberGfx;
    g.clear();

    if (phase === 'casting') {
      b.active = false;
      b.flight = 1;
      b.x = tip.x;
      b.y = tip.y;
    } else if (phase === 'idle' || phase === 'caught' || phase === 'escaped' || phase === 'line_broken') {
      // Bobber is pulled back to the rod and hidden.
      b.active = false;
      b.flight = 1;
      b.x = tip.x;
      b.y = tip.y;
      return;
    } else if (!b.active) {
      // Entering the water: start the cast flight.
      const power = machine && machine.landing !== 'bank' ? machine.castPower : 0.5;
      const landing = this.landingPoint(power);
      b.active = true;
      b.tx = landing.x;
      b.ty = landing.y;
      b.flight = 0;
      // Lemparan lebih kuat: terbang lebih lama dan lengkungnya lebih tinggi.
      b.dur = 0.7 + 0.5 * power;
      b.arc = 60 + 60 * power;
    }

    if (b.flight < 1) {
      b.flight = Math.min(1, b.flight + dt / b.dur);
      const t = b.flight;
      const s = this.scale();
      // Ease-out: pelampung melesat cepat lalu melambat saat mendarat.
      const e = 1 - (1 - t) * (1 - t);
      b.x = lerp(tip.x, b.tx, e);
      b.y = lerp(tip.y, b.ty, e) - Math.sin(t * Math.PI) * b.arc * s;
      if (b.flight >= 1) this.splash(b.tx, b.ty, 16, 0xffffff);
    } else if (phase === 'reeling' && machine) {
      // Pelampung tetap di titik tambat; gerakan ikan ada di updateHooked.
      const s = this.scale();
      b.x = b.tx + Math.sin(this.time * 5) * (machine.tension / 100) * 4 * s;
      b.y = b.ty;
    } else {
      b.x = b.tx;
      b.y = b.ty;
    }

    b.jitter = phase === 'bite' ? Math.sin(this.time * 40) * 2.5 : 0;
    b.sink = phase === 'bite' ? Math.min(8, b.sink + dt * 30) : Math.max(0, b.sink - dt * 30);
    const s = this.scale();
    const bob = phase === 'waiting' ? Math.sin(this.time * 3) * 2 : 0;
    const bx = b.x + b.jitter;
    const by = b.y + bob + b.sink;
    g.circle(bx, by, 5 * s).fill(0xe53935);
    g.rect(bx - 5 * s, by - 1.5 * s, 10 * s, 3 * s).fill(0xffffff);
    g.circle(bx, by + 6 * s, 4 * s).fill(0xffffff);
    if (phase === 'reeling') {
      const shadowX = bx + Math.sin(this.time * 4) * 18 * s;
      g.ellipse(shadowX, by + 18 * s, 18 * s, 6 * s).fill({ color: 0x0b3340, alpha: 0.45 });
    }
  }

  /** The fish under the surface: swims around the bobber, runs away on bursts, reels in with progress. */
  private updateHooked(machine: FishingMachine | null, dt: number): void {
    const g = this.hookedGfx;
    g.clear();
    this.hookedHalo.clear();
    const s = this.scale();
    const tip = this.rodTipScreen();
    const b = this.bobber;
    if (this.phase === 'reeling' && machine?.hooked) {
      const dx = b.tx - tip.x;
      const dy = b.ty - tip.y;
      const len = Math.hypot(dx, dy) || 1;
      this.fightDir = { x: dx / len, y: dy / len };
      const run = machine.burstRemaining > 0 ? 1 : 0;
      this.runLevel += (run - this.runLevel) * Math.min(1, dt * 8);
      const reeled = clamp(machine.progress / 100, 0, 1);
      const along = (this.runLevel * 70 - reeled * 35 + Math.sin(this.time * 2.3) * 8) * s;
      const side = Math.sin(this.time * 1.7 + 1) * 14 * s;
      const { x: ux, y: uy } = this.fightDir;
      this.hookedPos = { x: b.tx + ux * along - uy * side, y: b.ty + uy * along + ux * side };
      this.drawFishSprite(g, this.hookedPos, ux, machine.hooked, 0.7 + this.runLevel * 0.2, this.time * (8 + this.runLevel * 14), s);
      return;
    }
    if (this.departAge >= 0 && this.hookedPos) {
      this.departAge += dt;
      const t = this.departAge / 1.2;
      if (t >= 1) {
        this.departAge = -1;
        this.hookedPos = null;
        return;
      }
      const { x: ux, y: uy } = this.fightDir;
      const pos = { x: this.hookedPos.x + ux * this.departAge * this.departSpeed * s, y: this.hookedPos.y + uy * this.departAge * this.departSpeed * s };
      const species = machine?.hooked ?? null;
      if (species) this.drawFishSprite(g, pos, ux, species, 0.7 * (1 - t), this.time * 14, s);
      return;
    }
    this.hookedPos = null;
  }

  private drawFishSprite(g: Graphics, pos: { x: number; y: number }, facingX: number, species: { bodyColor: number; finColor: number } | null, alpha: number, tailPhase: number, s: number): void {
    const body = species?.bodyColor ?? 0xffffff;
    const fin = species?.finColor ?? 0xffffff;
    g.position.set(pos.x, pos.y);
    g.scale.set((facingX >= 0 ? 1 : -1) * 0.9 * s, 0.9 * s);
    drawFish(g, { body, fin, tailPhase, alpha });
    if (g === this.hookedGfx) {
      const tint = scatterTint(this.night);
      const h = this.hookedHalo;
      h.clear();
      h.position.set(pos.x, pos.y);
      h.scale.set((facingX >= 0 ? 1 : -1) * 0.9 * s * 1.12, 0.9 * s * 1.12);
      drawFish(h, { body: mixTowards(body, tint, 0.5), fin: mixTowards(fin, tint, 0.5), tailPhase, alpha: 1 });
    }
  }

  private drawLine(machine: FishingMachine | null): void {
    const g = this.line;
    g.clear();
    if (!this.bobber.active && this.phase !== 'casting') return;
    const s = this.scale();
    const tip = this.rodTipScreen();
    const b = this.bobber;
    const reeling = this.phase === 'reeling' && !!this.hookedPos;
    const end = reeling && this.hookedPos ? this.hookedPos : { x: b.x + b.jitter, y: b.y + b.sink };
    // Rasio tegangan terhadap batas senar: makin tegang, garis makin lurus dan warnanya berubah.
    const tolerance = machine?.context.rod.tensionTolerance ?? 70;
    const ratio = reeling && machine ? clamp(machine.tension / tolerance, 0, 1.2) : 0;
    const color = ratio >= 0.95 ? 0xff5252 : ratio >= 0.8 ? 0xffa94d : ratio >= 0.5 ? 0xfff1a8 : 0xffffff;
    const sag = (reeling ? lerp(28, 2, clamp(ratio, 0, 1)) : 14) * s;
    const mx = (tip.x + end.x) / 2;
    const my = (tip.y + end.y) / 2 + sag;
    g.moveTo(tip.x, tip.y).quadraticCurveTo(mx, my, end.x, end.y).stroke({ width: reeling && ratio > 0.8 ? 1.8 : 1.2, color, alpha: 0.9 });
  }

  private splash(x: number, y: number, n: number, color: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 110;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 60, life: 0, max: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 2.5 });
    }
    this.ripples.push({ x, y, age: 0, life: 1, maxR: 50 * this.scale(), color });
  }

  private sparkle(x: number, y: number, color: number): void {
    const a = Math.random() * Math.PI * 2;
    const sp = 80 + Math.random() * 160;
    this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.9 + Math.random() * 0.5, color, size: 3 + Math.random() * 3 });
  }

  private drawFx(dt: number): void {
    const g = this.fx;
    g.clear();
    const s = this.scale();
    this.ripplePulse += dt;
    if (this.bobber.active && (this.phase === 'waiting' || this.phase === 'bite')) {
      if (this.ripplePulse > (this.phase === 'bite' ? 0.25 : 1.4)) {
        this.ripplePulse = 0;
        this.ripples.push({ x: this.bobber.x, y: this.bobber.y + 4, age: 0, life: 1.4, maxR: 26 * s, color: 0xffffff });
      }
    }
    this.ripples = this.ripples.filter((r) => {
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) return false;
      const rad = lerp(4, r.maxR, t);
      g.ellipse(r.x, r.y, rad, rad * 0.35).stroke({ width: 2, color: r.color, alpha: 0.7 * (1 - t) });
      return true;
    });
    this.particles = this.particles.filter((p) => {
      p.life += dt;
      if (p.life >= p.max) return false;
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = 1 - p.life / p.max;
      g.circle(p.x, p.y, p.size * a + 0.5).fill({ color: p.color, alpha: a });
      return true;
    });
    if (this.landingTimer > 0) {
      this.landingTimer -= dt;
      if (this.landingQuality === 'perfect') {
        const b = this.bobber;
        const pulse = (14 + Math.sin(this.time * 10) * 3) * s;
        g.circle(b.tx, b.ty, pulse).stroke({ width: 2, color: 0xfff1a8, alpha: 0.8 });
      }
    }
  }

  private drawCatch(dt: number): void {
    const g = this.catchGfx;
    g.clear();
    const anim = this.catchAnim;
    if (!anim) return;
    anim.age += dt;
    const total = anim.duration + 2.6;
    if (anim.age >= total) {
      this.catchAnim = null;
      return;
    }
    const s = this.scale() * 1.6;
    const arrive = clamp(anim.age / anim.duration, 0, 1);
    const eased = 1 - Math.pow(1 - arrive, 3);
    const target = { x: this.w * 0.5, y: this.h * 0.3 };
    const x = lerp(anim.from.x, target.x, eased);
    const y = lerp(anim.from.y, target.y, eased) - Math.sin(arrive * Math.PI) * 120 * s;
    const spin = arrive < 1 ? (1 - arrive) * 8 : Math.sin(anim.age * 3) * 0.2;
    const hold = anim.age - anim.duration;
    const fade = hold > 1.0 ? clamp(1 - (hold - 1.0) / 1.2, 0, 1) : 1;
    g.position.set(x, y);
    g.rotation = spin;
    g.scale.set(s);
    if (arrive >= 1) {
      g.circle(0, 0, 60).fill({ color: RARITIES[anim.rarity].color, alpha: 0.18 * fade });
    }
    drawFish(g, { body: anim.color, fin: anim.fin, angry: anim.speciesId === 'ikan_mas_koki', tailPhase: anim.age * 10, alpha: fade });
  }
}
