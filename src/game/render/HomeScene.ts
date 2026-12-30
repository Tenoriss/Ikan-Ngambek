import { Application, Container, Graphics, Sprite, Text } from 'pixi.js';
import { HOME_INTERACTABLES, HOME_WORLD, cameraOffsetX, nearestInteractable, stepPlayer, type InteractableId, type Vec2 } from '../world/homeWorld';
import { drawCharacter, PLAYER_PALETTE, type CharacterPalette } from './drawCharacter';
import { drawMotorbike } from './drawMotorbike';
import { drawMoon, drawStars, seeded as seededRng, starField, type Star } from './nightSky';
import { WaterDisplacement, prefersReducedMotion } from './waterDisplacement';
import { Roughness } from './roughness';
import { releaseDetachedApp } from './renderSafety';
import { configureHalo, scatterPalette, scatterTint } from './subsurface';
import { glowSprite, softShadow } from './surfaceFx';
import { barkLines, canopyRim, canopySpeckle, grassBlades, mountainFacets, ridgeRim, rimColor } from './surfaceDetail';
import { ChimneySmoke, GodRays, drawGrade } from './atmosphere';
import { BUSH_PALETTE, GRASS_PALETTE, bakeTexture, bushGraphic, drawBarrel, drawCrate, drawLogPile, drawPlanter, drawRocks, scatterInstances, tuftGraphic } from './sceneDressing';

/**
 * Home hub scene. Side-on 2.5D village: the player's house, a shop stall, and the Ojek Pancing post.
 * World coordinates are defined in homeWorld.ts. This class draws and advances the player's walk;
 * game state (coins, stamina, panels) lives outside.
 */

const OJEK_PALETTE: CharacterPalette = { shirt: 0x2e7d32, shirtDark: 0x1b5e20, hat: 0xd64545, hatBand: 0x7a1d1d, pants: 0x37474f, hair: 0x1d1d1d };
const SHOP_PALETTE: CharacterPalette = { shirt: 0x3d7fd1, shirtDark: 0x2a5c99, hat: 0xf5f0e1, hatBand: 0xd64545, pants: 0x4a3a2a, hair: 0x5a3a20 };

/** Deterministic pseudo-random so decorations stay in the same place between sessions. */
const seeded = seededRng;

/** Kekuatan distorsi scene rumah (lebih lembut dari air empang). */
const HOME_WARP = 3;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export interface HomeSceneOptions {
  username: string;
  /** Returns the current movement axis (joystick + keyboard). */
  input: () => Vec2;
  onNearbyChange: (id: InteractableId | null) => void;
  /** Dipanggil berkala (setiap ~0,5 detik) dengan detik berjalan, untuk menguras stamina. */
  onWalk?: (seconds: number) => void;
}

export class HomeScene {
  private app: Application | null = null;
  private destroyed = false;
  private readonly world = new Container();
  private readonly sky = new Graphics();
  private readonly staticGfx = new Graphics();
  private readonly labels = new Container();
  private readonly player = new Container();
  private readonly playerHalo = new Graphics();
  /** Bayangan lembut dan pantulan cahaya jendela (GI 2D), di atas tanah dan di bawah karakter. */
  private readonly homeFx = new Container();
  private readonly windowGi: ReturnType<typeof glowSprite>[] = [];
  private readonly playerShadow = softShadow(64, 16, 0.4);
  /** Cahaya tepi dari matahari (siang) atau bulan (malam) di pohon dan gunung. */
  private readonly rimGfx = new Graphics();
  /** Rumput dan semak instanced: satu tekstur, banyak sprite (batch). */
  private buildVegetation(): void {
    const app = this.app;
    if (!app) return;
    const rnd = seeded(77);
    const tuft = bakeTexture(app, tuftGraphic);
    const bush = bakeTexture(app, bushGraphic);
    scatterInstances(this.vegetation, tuft, rnd, 260, { x0: 0, x1: HOME_WORLD.width, y0: 400, y1: 472 }, GRASS_PALETTE, { min: 0.7, max: 1.3 });
    scatterInstances(this.vegetation, bush, rnd, 14, { x0: 40, x1: HOME_WORLD.width - 40, y0: 440, y1: 470 }, BUSH_PALETTE, { min: 0.6, max: 1 });
  }

  /** Properti dekorasi: kayu bakar, tong, pot, kotak, dan batu. Tidak menghalangi interaksi. */
  private buildProps(g: Graphics): void {
    drawLogPile(g, 120, 530, 1);
    drawPlanter(g, 232, 532, 1);
    drawPlanter(g, 608, 532, 1);
    drawBarrel(g, 1140, 540, 1);
    drawCrate(g, 1180, 540, 1);
    drawCrate(g, 1180, 514, 0.8);
    drawRocks(g, 1260, 556, 1);
  }

  /** Cahaya tepi punggung gunung: di bawah bangunan agar tidak melintasi rumah. */
  private readonly hillRimGfx = new Graphics();
  /** Bangunan (rumah, toko, pos Ojek) di layer sendiri, di atas cahaya gunung. */
  private readonly buildingGfx = new Graphics();
  /** Vegetasi instanced (rumput dan semak) dari satu tekstur, di bawah bangunan. */
  private readonly vegetation = new Container();
  private readonly rays = new GodRays();
  private readonly grade = new Graphics();
  private smoke: ChimneySmoke | null = null;
  private readonly canopies: { x: number; y: number; r: number }[] = [];
  private readonly playerHaloRod = new Graphics();
  private readonly playerBody = new Graphics();
  private readonly playerRod = new Graphics();
  private readonly npcShop = new Container();
  private readonly npcShopBody = new Graphics();
  private readonly npcShopRod = new Graphics();
  private readonly npcOjek = new Container();
  private readonly npcOjekBody = new Graphics();
  private readonly npcOjekRod = new Graphics();
  private readonly motor = new Graphics();
  private readonly dyn = new Graphics();
  private readonly clouds = new Graphics();
  /** Dua burung kecil yang sesekali melintas di langit (ambient, tanpa memengaruhi gameplay). */
  private readonly birds = new Graphics();
  private readonly stars = new Graphics();
  /** Distorsi lembut seluruh scene (fatamorgana panas dan riak). */
  private readonly warp = new WaterDisplacement(HOME_WARP);
  /** Tekstur kasar (ringan, statis). */
  private readonly rough = new Roughness(0.045);
  private readonly starList: Star[] = starField(90, 0.62, 23);
  private time = 0;
  private w = 0;
  private h = 0;
  private scale = 1;
  private pos: Vec2 = { x: HOME_WORLD.spawnDoor.x, y: HOME_WORLD.spawnDoor.y };
  private facing: 1 | -1 = 1;
  private walkPhase = 0;
  private moving = false;
  private nearest: InteractableId | null = null;
  private butterflies: { baseX: number; baseY: number; phase: number; color: number }[] = [];
  private readonly nightGfx = new Graphics();
  private night = false;
  private walkAccum = 0;

  constructor(private readonly opts: HomeSceneOptions) {}

  /** Malam: lapisan biru gelap di atas scene. Boleh dipanggil sebelum atau sesudah mount. */
  setNight(on: boolean): void {
    this.night = on;
    // Setelah destroy, Graphics sudah dilepas; jangan digambar ulang.
    if (!this.app) return;
    this.drawRim();
    this.relayout();
  }

  /** Places the player (used on first load and after returning from fishing). */
  setSpawn(p: { x: number; y: number; facing: 1 | -1 }): void {
    this.pos = { x: p.x, y: p.y };
    this.facing = p.facing;
  }

  async mount(container: HTMLElement): Promise<void> {
    const app = new Application();
    await app.init({
      resizeTo: container,
      backgroundColor: 0x9fdcf0,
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
    // Label Pixi memakai font saat dibuat; tunggu font display siap agar tidak jatuh ke fallback.
    await document.fonts.load("800 16px 'Baloo 2'").catch(() => undefined);
    container.appendChild(app.canvas);
    app.canvas.style.touchAction = 'none';

    this.buildWorld();
    configureHalo(this.playerHalo, 0.3);
    this.player.addChild(this.playerShadow, this.playerHalo, this.playerBody, this.playerRod);
    // Bayangan lembut di bawah rumah, toko, dan pos Ojek.
    this.homeFx.addChild(
      placed(softShadow(440, 40, 0.38), 430, 528),
      placed(softShadow(230, 26, 0.32), 1000, 530),
      placed(softShadow(240, 26, 0.32), 1600, 532),
    );
    // Pantulan cahaya jendela ke tanah (GI 2D).
    for (const wx of [334, 538]) {
      const gi = glowSprite(150, 80, 0.12, 0xffd27a);
      gi.position.set(wx, 470);
      this.windowGi.push(gi);
      this.homeFx.addChild(gi);
    }
    this.npcShop.addChild(this.npcShopBody, this.npcShopRod);
    this.npcOjek.addChild(this.npcOjekBody, this.npcOjekRod);
    this.world.addChild(this.staticGfx, this.vegetation, this.hillRimGfx, this.rimGfx, this.buildingGfx, this.homeFx, this.labels, this.motor, this.npcShop, this.npcOjek, this.dyn, this.player);
    app.stage.addChild(this.sky, this.stars, this.clouds, this.birds, this.world, this.rays.g, this.nightGfx, this.grade);

    this.warp.attach(app.stage);
    this.rough.attach(app.stage);
    const reduced = prefersReducedMotion();
    this.warp.setEnabled(!reduced);
    app.stage.filters = reduced ? [] : [this.warp.filter];

    app.ticker.add((t) => this.frame(t.deltaMS / 1000));
    this.relayout();
    app.renderer.on('resize', () => this.relayout());
  }

  destroy(): void {
    this.destroyed = true;
    this.app?.destroy(true, { children: true });
    this.app = null;
  }

  private relayout(): void {
    if (!this.app) return;
    this.w = this.app.screen.width;
    this.h = this.app.screen.height;
    this.scale = Math.min(1.4, Math.max(0.7, Math.min(this.w / 520, this.h / 640)));
    this.drawSky();
    this.rough.resize(this.w, this.h);
    this.clouds.alpha = this.night ? 0.3 : 1;
  }

  // ---- static drawing -------------------------------------------------------

  private drawSky(): void {
    const g = this.sky;
    g.clear();
    const bands = 20;
    const top = this.night ? 0x050b20 : 0xa6e0f5;
    const bottom = this.night ? 0x1c3566 : 0xe9f8e0;
    for (let i = 0; i < bands; i++) {
      const t = i / bands;
      const c = mix(top, bottom, t);
      g.rect(0, (this.h * i) / bands, this.w, this.h / bands + 1).fill(c);
    }
    if (this.night) {
      drawMoon(g, this.w * 0.85, this.h * 0.14, Math.max(18, this.w * 0.05));
    } else {
      g.circle(this.w * 0.85, this.h * 0.14, Math.max(22, this.w * 0.07)).fill({ color: 0xfff3b0, alpha: 0.95 });
    }
  }

  private buildWorld(): void {
    const g = this.staticGfx;
    const W = HOME_WORLD.width;
    const rnd = seeded(7);

    // Far hills
    g.poly([0, 330, 260, 240, 520, 310, 820, 220, 1120, 300, 1460, 230, 1800, 300, 2100, 250, 2400, 320, 2400, 420, 0, 420]).fill(0x8fc98a);
    g.poly([0, 370, 380, 310, 700, 370, 1000, 300, 1400, 380, 1800, 320, 2200, 370, 2400, 340, 2400, 430, 0, 430]).fill(0x6fb06a);

    // Tekstur gunung: guratan dan sisi terang-gelap di punggung.
    mountainFacets(g, [0, 330, 260, 240, 520, 310, 820, 220, 1120, 300, 1460, 230, 1800, 300, 2100, 250, 2400, 320], rnd, 420);
    mountainFacets(g, [0, 370, 380, 310, 700, 370, 1000, 300, 1400, 380, 1800, 320, 2200, 370, 2400, 340], rnd, 430);

    // Grass field and dirt road
    g.rect(0, 380, W, 240).fill(0x7cb85a);
    for (let x = 0; x < W; x += 40) g.rect(x + rnd() * 20, 392 + rnd() * 60, 14, 4).fill({ color: 0x5f9a48, alpha: 0.7 });
    g.rect(0, 478, W, 96).fill(0xd9b27c);
    g.rect(0, 478, W, 4).fill(0xb98f57);
    g.rect(0, 570, W, 6).fill(0xb98f57);
    for (let x = 0; x < W; x += 26) g.circle(x + rnd() * 18, 490 + rnd() * 70, 2 + rnd() * 2).fill({ color: 0xc49a62, alpha: 0.8 });

    // Helai rumput di padang (statis, sebelum jalan)
    grassBlades(g, 0, W, 385, 470, rnd, 900, [0x5f9a48, 0x9ad46a, 0x6fae50, 0x4d8a3a]);

    // Trees (drawn behind everything at the back)
    for (const tx of [60, 1150, 1900, 2250, 2360]) {
      g.rect(tx - 8, 330, 16, 70).fill(0x7a4d2a);
      barkLines(g, tx - 8, 330, 400, 16, rnd, 4);
      g.circle(tx, 300, 50).fill(0x3f8f3a);
      g.circle(tx - 26, 320, 34).fill(0x2f7a32);
      g.circle(tx + 28, 322, 32).fill(0x367f36);
      this.canopies.push({ x: tx, y: 300, r: 50 }, { x: tx - 26, y: 320, r: 34 }, { x: tx + 28, y: 322, r: 32 });
      canopySpeckle(g, tx, 300, 50, rnd, 40);
      canopySpeckle(g, tx - 26, 320, 34, rnd, 24);
      canopySpeckle(g, tx + 28, 322, 32, rnd, 22);
    }

    // Bushes and rocks
    for (const [bx, by] of [[660, 470], [1300, 470], [1820, 470], [2060, 470]]) {
      g.circle(bx, by, 22).fill(0x3d8a3a);
      g.circle(bx + 20, by + 4, 16).fill(0x4a9a44);
      canopySpeckle(g, bx, by, 22, rnd, 16);
      canopySpeckle(g, bx + 20, by + 4, 16, rnd, 10);
    }
    for (const [rx, ry] of [[1240, 556], [2150, 552]]) g.ellipse(rx, ry, 18, 9).fill(0x9a9080);

    // Flowers along the grass
    const colors = [0xff6b8a, 0xffd23f, 0xffffff, 0xb388ff];
    for (let i = 0; i < 90; i++) {
      const fx = rnd() * W;
      const fy = 385 + rnd() * 80;
      if (fy > 470 && fy < 480) continue;
      g.moveTo(fx, fy).lineTo(fx, fy + 7).stroke({ width: 1.5, color: 0x3f7a30 });
      g.circle(fx, fy, 3).fill(colors[i % colors.length]);
    }

    // Fence segment near the garden
    for (let x = 640; x < 900; x += 40) {
      g.rect(x, 430, 8, 50).fill(0xf0e0c0);
      g.rect(x - 4, 434, 48, 6).fill(0xe2cfa6);
    }
    this.drawRim();
    this.buildVegetation();
    this.buildProps(this.buildingGfx);
    this.drawHouse(this.buildingGfx);
    this.smoke = new ChimneySmoke(538, 190);
    this.world.addChild(this.smoke.root);
    this.drawStall(this.buildingGfx);
    this.drawOjekPost(this.buildingGfx);

    // Lamp posts
    for (const lx of [820, 2000]) {
      g.rect(lx, 380, 6, 100).fill(0x3a3a3a);
      g.circle(lx + 3, 376, 9).fill(0xfff1a8);
    }

    // Text labels (world space)
    this.addLabel('TOKO PANCING', 1000, 418, 15, 0xffffff);
    this.addLabel('OJEK PANCING', 1600, 330, 15, 0xffffff);
    this.addLabel('Rumah ' + this.opts.username, 430, 345, 14, 0x3b2418);

    // Butterflies (animated in frame)
    for (let i = 0; i < 4; i++) this.butterflies.push({ baseX: 300 + i * 500, baseY: 380 + rnd() * 40, phase: rnd() * 6, color: [0xff9ad5, 0xffe066, 0x9ad5ff, 0xffb3e6][i] });
  }

  /** Cahaya tepi di pohon dan gunung: digambar ulang saat siang/malam berganti. */
  private drawRim(): void {
    const { color, alpha } = rimColor(this.night);
    const hills = this.hillRimGfx;
    hills.clear();
    ridgeRim(hills, [0, 330, 260, 240, 520, 310, 820, 220, 1120, 300, 1460, 230, 1800, 300, 2100, 250, 2400, 320], color, alpha);
    ridgeRim(hills, [0, 370, 380, 310, 700, 370, 1000, 300, 1400, 380, 1800, 320, 2200, 370, 2400, 340], color, alpha * 0.7);
    const g = this.rimGfx;
    g.clear();
    for (const c of this.canopies) canopyRim(g, c.x, c.y, c.r, color, alpha);
  }

  private addLabel(text: string, x: number, y: number, size: number, fill: number): void {
    const t = new Text({ text, style: { fontFamily: "'Baloo 2', Nunito, system-ui, sans-serif", fontSize: size, fill, fontWeight: '900', stroke: { color: 0x1f2d3a, width: 3 } } });
    t.anchor.set(0.5);
    t.position.set(x, y);
    this.labels.addChild(t);
  }

  private drawHouse(g: Graphics): void {
    // Walls (cream planks), roof (red tiles), chimney
    g.rect(260, 300, 340, 220).fill(0xf5deb3);
    for (let y = 310; y < 520; y += 18) g.rect(260, y, 340, 2).fill({ color: 0xd9b98a, alpha: 0.8 });
    g.rect(262, 512, 336, 8).fill(0xc9a77a);
    g.poly([236, 306, 430, 170, 624, 306]).fill(0xc0392b);
    g.poly([236, 306, 430, 170, 430, 186, 254, 306]).fill({ color: 0xa02d22, alpha: 0.6 });
    for (let r = 0; r < 4; r++) {
      for (let c = -r; c <= r; c++) g.circle(430 + c * 26 + (r % 2) * 13, 240 + r * 18, 8).fill({ color: 0xa02d22, alpha: 0.55 });
    }
    g.rect(520, 196, 36, 70).fill(0x8d4e3a);
    g.rect(516, 192, 44, 8).fill(0x6b3a2a);
    // Windows with warm light and flower boxes
    for (const wx of [292, 496]) {
      g.rect(wx - 4, 366, 92, 78).fill(0x6b4226);
      g.rect(wx, 370, 84, 70).fill(0xffe38a);
      g.rect(wx + 40, 370, 4, 70).fill(0x6b4226);
      g.rect(wx, 404, 84, 4).fill(0x6b4226);
      g.rect(wx - 6, 446, 96, 8).fill(0x8a5a30);
      for (let f = 0; f < 4; f++) g.circle(wx + 8 + f * 22, 440, 5).fill([0xff6b8a, 0xffd23f][f % 2]);
    }
    // Door, knob, step
    g.rect(396, 420, 68, 92).fill(0x6b4226);
    g.rect(402, 426, 56, 86).fill(0x8a5a30);
    g.circle(446, 472, 4).fill(0xffd23f);
    g.rect(386, 512, 88, 10).fill(0xa8a090);
    // Mailbox
    g.rect(676, 440, 6, 70).fill(0x5a4030);
    g.roundRect(664, 414, 30, 26, 6).fill(0x3d7fd1);
    g.rect(664, 428, 30, 3).fill(0x2a5c99);
  }

  private drawStall(g: Graphics): void {
    // Poles, striped awning, counter with goods
    g.rect(932, 396, 6, 124).fill(0x6b4226);
    g.rect(1064, 396, 6, 124).fill(0x6b4226);
    for (let i = 0; i < 6; i++) g.rect(930 + i * 24, 382, 24, 22).fill(i % 2 ? 0xffffff : 0xd64545);
    g.poly([926, 382, 1076, 382, 1066, 360, 936, 360]).fill(0xd64545);
    g.rect(942, 470, 116, 50).fill(0x8a5a30);
    g.rect(936, 464, 128, 8).fill(0xa86f40);
    // Goods: fish on display and bait boxes
    g.ellipse(964, 458, 12, 6).fill(0x8fb8c9);
    g.ellipse(1000, 458, 12, 6).fill(0xff7a3d);
    g.rect(1026, 448, 18, 14).fill(0x3d7fd1);
  }

  private drawOjekPost(g: Graphics): void {
    // Signpost and tiny shelter for the driver to wait under
    g.rect(1528, 330, 6, 190).fill(0x5a4030);
    g.roundRect(1480, 296, 240, 44, 8).fill(0xff7a3d);
    g.roundRect(1480, 296, 240, 44, 8).stroke({ width: 3, color: 0xc4541a });
    g.rect(1636, 230, 6, 70).fill(0x5a4030);
    g.poly([1600, 224, 1700, 224, 1700, 250, 1600, 250]).fill(0xffc04d);
    g.rect(1570, 520, 60, 6).fill({ color: 0x3d2b1a, alpha: 0.35 });
    // Seat/bench
    g.roundRect(1460, 500, 60, 10, 4).fill(0x8a5a30);
    g.rect(1466, 510, 6, 14).fill(0x5a4030);
    g.rect(1514, 510, 6, 14).fill(0x5a4030);
  }

  // ---- frame ----------------------------------------------------------------

  private frame(dt: number): void {
    if (!this.app) return;
    this.time += dt;
    const axis = this.opts.input();
    const magnitude = Math.hypot(axis.x, axis.y);
    this.moving = magnitude > 0.05;
    if (this.moving) {
      this.walkAccum += dt;
      if (this.walkAccum >= 0.5) {
        this.opts.onWalk?.(this.walkAccum);
        this.walkAccum = 0;
      }
      this.pos = stepPlayer(this.pos, axis, dt);
      if (Math.abs(axis.x) > 0.15) this.facing = axis.x < 0 ? -1 : 1;
      this.walkPhase += dt * 10;
    }
    const near = nearestInteractable(this.pos)?.id ?? null;
    if (near !== this.nearest) {
      this.nearest = near;
      this.opts.onNearbyChange(near);
    }
    this.warp.update(this.time, HOME_WARP);
    this.rays.draw(this.w * 0.85, this.h * 0.14, this.h, this.time, this.night);
    drawGrade(this.grade, this.w, this.h, this.night);
    this.smoke?.update(dt, this.night);
    for (const gi of this.windowGi) gi.alpha = this.night ? 0.28 : 0.12;
    // Cahaya tepi berkedip pelan (bulan) atau stabil (matahari).
    this.rimGfx.alpha = this.night ? 0.8 + 0.2 * Math.sin(this.time * 1.5) : 1;
    this.layout();
    this.drawActors();
    this.drawDynamic();
    if (this.night) drawStars(this.stars, this.starList, this.w, this.h, this.time, Math.max(0.8, this.scale));
    else this.stars.clear();
  }

  private layout(): void {
    this.nightGfx.clear();
    if (this.night) this.nightGfx.rect(0, 0, this.w, this.h).fill({ color: 0x0a1638, alpha: 0.3 });
    const s = this.scale;
    this.world.scale.set(s);
    this.world.position.set(cameraOffsetX(this.pos.x, this.w, s), this.h * 0.7 - 545 * s);
  }

  private drawActors(): void {
    // Player
    this.player.position.set(this.pos.x, this.pos.y);
    this.player.scale.set(0.85 * this.facing, 0.85);
    const playerState = {
      pose: this.moving ? ('walk' as const) : ('idle' as const),
      time: this.time,
      walkPhase: this.walkPhase,
      rodTipX: 58,
      rodTipY: -92,
      showRod: false,
      palette: PLAYER_PALETTE,
    };
    drawCharacter(this.playerBody, this.playerRod, playerState);
    // Halo tipis di belakang karakter (subsurface scattering murah).
    this.playerHalo.clear();
    this.playerHalo.scale.set(1.06);
    drawCharacter(this.playerHalo, this.playerHaloRod, { ...playerState, palette: scatterPalette(PLAYER_PALETTE, scatterTint(this.night)) });

    // Shopkeeper stands behind/in front of the counter
    this.npcShop.position.set(1000, 528);
    this.npcShop.scale.set(0.85, 0.85);
    drawCharacter(this.npcShopBody, this.npcShopRod, { pose: 'idle', time: this.time + 1.3, rodTipX: 0, rodTipY: 0, showRod: false, palette: SHOP_PALETTE });

    // Ojek driver next to the motorbike
    this.npcOjek.position.set(1600, 528);
    this.npcOjek.scale.set(0.85, 0.85);
    drawCharacter(this.npcOjekBody, this.npcOjekRod, { pose: 'idle', time: this.time + 0.4, rodTipX: 0, rodTipY: 0, showRod: false, palette: OJEK_PALETTE });

    drawMotorbike(this.motor);
    this.motor.position.set(1670, 532);
    this.motor.scale.set(0.9, 0.9);
  }

  private drawDynamic(): void {
    const g = this.dyn;
    g.clear();
    // Interaction ring around the nearest interactable
    if (this.nearest) {
      const it = HOME_INTERACTABLES.find((i) => i.id === this.nearest);
      if (it) {
        const pulse = 1 + Math.sin(this.time * 6) * 0.08;
        g.ellipse(it.x, it.y + 6, 60 * pulse, 16 * pulse).stroke({ width: 4, color: 0xffd23f, alpha: 0.9 });
      }
    }
    // Butterflies drifting over the flowers
    for (const b of this.butterflies) {
      const x = b.baseX + Math.sin(this.time * 0.6 + b.phase) * 60;
      const y = b.baseY - Math.abs(Math.sin(this.time * 1.4 + b.phase)) * 30;
      const flap = Math.abs(Math.sin(this.time * 14 + b.phase));
      g.ellipse(x - 5, y, 5 * flap + 1, 5).fill(b.color);
      g.ellipse(x + 5, y, 5 * flap + 1, 5).fill(b.color);
    }
    // Clouds drift on the screen-level layer (parallax)
    this.clouds.clear();
    for (let i = 0; i < 3; i++) {
      const cx = ((this.time * (8 + i * 4) + i * 300) % (this.w + 300)) - 150;
      const cy = this.h * (0.1 + i * 0.05);
      this.clouds.circle(cx, cy, 26).fill({ color: 0xffffff, alpha: 0.85 });
      this.clouds.circle(cx + 26, cy + 6, 20).fill({ color: 0xffffff, alpha: 0.85 });
      this.clouds.circle(cx - 24, cy + 8, 18).fill({ color: 0xffffff, alpha: 0.85 });
    }
    // Burung melintas: tiap burung terbang sekitar 22 detik lalu muncul lagi, dengan jeda berbeda.
    this.birds.clear();
    if (!this.night) {
      for (let i = 0; i < 2; i++) {
        const period = 22 + i * 9;
        const phase = ((this.time + i * 11) % period) / period;
        if (phase > 0.9) continue;
        const bx = -40 + phase * (this.w + 80);
        const by = this.h * (0.16 + i * 0.07) + Math.sin(this.time * 2 + i) * 4;
        const wing = Math.sin(this.time * 9 + i) * 3;
        this.birds
          .moveTo(bx - 7, by + wing)
          .quadraticCurveTo(bx - 3, by - 4, bx, by)
          .quadraticCurveTo(bx + 3, by - 4, bx + 7, by + wing)
          .stroke({ width: 1.6, color: 0x3a4a55, alpha: 0.85 });
      }
    }
  }
}

/** Menempatkan sprite di koordinat dunia dan mengembalikannya (untuk dirangkai). */
function placed(sp: Sprite, x: number, y: number): Sprite {
  sp.position.set(x, y);
  return sp;
}

function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(lerp(ar, br, t)) << 16) | (Math.round(lerp(ag, bg, t)) << 8) | Math.round(lerp(ab, bb, t));
}
