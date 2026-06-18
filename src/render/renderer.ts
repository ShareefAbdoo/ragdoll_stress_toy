import * as PIXI from 'pixi.js';
import { PIXELS_PER_METER } from '../constants';
import type { Limb } from '../physics/ragdoll';

export interface Renderer {
  app: PIXI.Application;
  limbGraphics: Map<string, PIXI.Graphics>;
  jointDots: PIXI.Graphics;
  hitFlash: PIXI.Graphics;
  hitFlashAlpha: number;
}

export function physicsToPixels(x: number, y: number): { x: number; y: number } {
  return { x: x * PIXELS_PER_METER, y: y * PIXELS_PER_METER };
}

// Limb color palette — body parts get distinct but harmonious tones
const LIMB_COLORS: Record<string, number> = {
  head:        0xe8d5c4,
  torso:       0xc9b9a8,
  upper_arm_l: 0xb8a898,
  lower_arm_l: 0xa89888,
  upper_arm_r: 0xb8a898,
  lower_arm_r: 0xa89888,
  upper_leg_l: 0x9a8878,
  lower_leg_l: 0x8a7868,
  upper_leg_r: 0x9a8878,
  lower_leg_r: 0x8a7868,
};

const LIMB_STROKE: Record<string, number> = {
  head:        0xf5e6d3,
  torso:       0xd4c4b3,
  upper_arm_l: 0xc4b4a3,
  lower_arm_l: 0xb4a493,
  upper_arm_r: 0xc4b4a3,
  lower_arm_r: 0xb4a493,
  upper_leg_l: 0xa89888,
  lower_leg_l: 0x988878,
  upper_leg_r: 0xa89888,
  lower_leg_r: 0x988878,
};

export async function initRenderer(): Promise<Renderer> {
  const app = new PIXI.Application();
  await app.init({
    width:           window.innerWidth,
    height:          window.innerHeight,
    backgroundColor: 0x0a0a0f,
    antialias:       true,
    resolution:      window.devicePixelRatio || 1,
    autoDensity:     true,
  });

  document.getElementById('canvas-container')!.appendChild(app.canvas);

  // Background: radial vignette + subtle grid
  drawBackground(app);

  const hitFlash = new PIXI.Graphics();
  hitFlash.alpha = 0;
  app.stage.addChild(hitFlash);

  const limbGraphics = new Map<string, PIXI.Graphics>();
  const jointDots = new PIXI.Graphics();
  app.stage.addChild(jointDots);

  return { app, limbGraphics, jointDots, hitFlash, hitFlashAlpha: 0 };
}

function drawBackground(app: PIXI.Application): void {
  const W = window.innerWidth;
  const H = window.innerHeight;

  // Dark grid
  const grid = new PIXI.Graphics();
  const gridSize = 60;
  grid.setStrokeStyle({ width: 1, color: 0xffffff, alpha: 0.025 });
  for (let x = 0; x < W; x += gridSize) {
    grid.moveTo(x, 0).lineTo(x, H);
  }
  for (let y = 0; y < H; y += gridSize) {
    grid.moveTo(0, y).lineTo(W, y);
  }
  grid.stroke();
  app.stage.addChild(grid);

  // Vignette (radial dark overlay at edges)
  const vignette = new PIXI.Graphics();
  // Use a series of concentric circles fading from transparent center to dark edge
  const steps = 8;
  for (let i = steps; i >= 1; i--) {
    const r = Math.max(W, H) * (i / steps) * 0.85;
    const alpha = (1 - i / steps) * 0.55;
    vignette.circle(W / 2, H / 2, r).fill({ color: 0x000000, alpha });
  }
  app.stage.addChild(vignette);

  // Floor indicator — subtle glow line at bottom
  const floor = new PIXI.Graphics();
  floor.moveTo(0, H - 1).lineTo(W, H - 1);
  floor.setStrokeStyle({ width: 2, color: 0xf97316, alpha: 0.18 });
  floor.stroke();
  app.stage.addChild(floor);
}

export function syncLimbs(renderer: Renderer, limbs: Limb[]): void {
  const { app, limbGraphics, jointDots } = renderer;

  for (const limb of limbs) {
    let g = limbGraphics.get(limb.name);
    if (!g) {
      g = new PIXI.Graphics();
      app.stage.addChild(g);
      limbGraphics.set(limb.name, g);
    }

    const pos = limb.body.translation();
    const rot = limb.body.rotation();
    const px  = physicsToPixels(pos.x, pos.y);

    const fillColor   = LIMB_COLORS[limb.name]  ?? 0xaaaaaa;
    const strokeColor = LIMB_STROKE[limb.name]  ?? 0xcccccc;
    const hw = limb.hw * PIXELS_PER_METER;
    const hh = limb.hh * PIXELS_PER_METER;
    const radius = limb.name === 'head' ? Math.min(hw, hh) : 4;

    g.clear();
    g.position.set(px.x, px.y);
    g.rotation = rot;

    if (limb.name === 'head') {
      // Head: circle
      g.circle(0, 0, hw).fill({ color: fillColor });
      g.circle(0, 0, hw).stroke({ width: 1.5, color: strokeColor });
      // Eyes
      g.circle(-hw * 0.28, -hw * 0.1, hw * 0.1).fill({ color: 0x1a1a2e });
      g.circle( hw * 0.28, -hw * 0.1, hw * 0.1).fill({ color: 0x1a1a2e });
    } else {
      // Capsule-like rounded rect
      g.roundRect(-hw, -hh, hw * 2, hh * 2, radius).fill({ color: fillColor });
      g.roundRect(-hw, -hh, hw * 2, hh * 2, radius).stroke({ width: 1, color: strokeColor, alpha: 0.7 });
    }
  }

  // Joint dots
  jointDots.clear();
  for (const limb of limbs) {
    const pos = limb.body.translation();
    const px  = physicsToPixels(pos.x, pos.y);
    jointDots.circle(px.x, px.y, 2.5).fill({ color: 0xf97316, alpha: 0.5 });
  }
}

export function flashHit(renderer: Renderer): void {
  renderer.hitFlashAlpha = 0.18;
}

export function stepFlash(renderer: Renderer): void {
  if (renderer.hitFlashAlpha <= 0) return;
  renderer.hitFlashAlpha = Math.max(0, renderer.hitFlashAlpha - 0.008);
  const W = window.innerWidth;
  const H = window.innerHeight;
  renderer.hitFlash.clear();
  if (renderer.hitFlashAlpha > 0) {
    renderer.hitFlash
      .rect(0, 0, W, H)
      .fill({ color: 0xf97316, alpha: renderer.hitFlashAlpha });
  }
}
