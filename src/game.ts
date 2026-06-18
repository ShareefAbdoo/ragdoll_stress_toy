import RAPIER from '@dimforge/rapier2d';
import { TIMESTEP, MAX_DELTA } from './constants';
import { createWorld } from './physics/world';
import { createRagdoll, stepMotors, applyHeadSpring, resetRagdoll, type Ragdoll } from './physics/ragdoll';
import { initRenderer, syncLimbs, stepFlash, type Renderer } from './render/renderer';
import { initMouse, applyDragForce, pickLimb, startDrag, wasDraggedThisPress, isDragging, getMouseWorld } from './input/mouse';
import { applyWeapon, type WeaponId } from './weapons/weapons';

const SPRING_COOLDOWN_MS = 5000; // float free for 5s after release

export interface GameState {
  world:    RAPIER.World;
  ragdoll:  Ragdoll;
  renderer: Renderer;
  activeWeapon: WeaponId;
}

export async function initGame(): Promise<GameState> {
  const world    = createWorld();
  const ragdoll  = createRagdoll(world);
  const renderer = await initRenderer();

  initMouse(renderer.app.canvas as HTMLCanvasElement, world);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') resetRagdoll(ragdoll, world);
  });

  return { world, ragdoll, renderer, activeWeapon: 'fist' };
}

export function startGameLoop(state: GameState): void {
  let lastTime        = performance.now();
  let accumulator     = 0;
  let springCooldownEnd = 0;   // ms timestamp — spring disabled until this
  let wasDragging     = false;

  function loop(now: number): void {
    const dt = Math.min((now - lastTime) / 1000, MAX_DELTA);
    lastTime = now;
    accumulator += dt;

    const dragging = isDragging();

    // Detect release: start the 5s free-float cooldown
    if (wasDragging && !dragging) {
      springCooldownEnd = now + SPRING_COOLDOWN_MS;
    }
    wasDragging = dragging;

    const springOn = !dragging && now >= springCooldownEnd;

    while (accumulator >= TIMESTEP) {
      applyDragForce();
      if (springOn) applyHeadSpring(state.ragdoll);
      stepMotors(state.ragdoll);
      state.world.step();
      accumulator -= TIMESTEP;
    }

    syncLimbs(state.renderer, state.ragdoll.limbs);
    stepFlash(state.renderer);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

export function setWeapon(state: GameState, id: WeaponId): void {
  state.activeWeapon = id;
}

export function handleClick(state: GameState, clientX: number, clientY: number): void {
  if (wasDraggedThisPress()) return;
  applyWeapon(state.activeWeapon, clientX, clientY, state.ragdoll, state.renderer);
}

export function handleMouseDown(state: GameState, clientX: number, clientY: number): void {
  const body = pickLimb(state.ragdoll.limbs, clientX, clientY);
  if (body) {
    const { x, y } = getMouseWorld();
    startDrag(body, x, y);
  }
}
