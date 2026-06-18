import type { Ragdoll } from '../physics/ragdoll';
import { onHit } from '../physics/ragdoll';
import { flashHit } from '../render/renderer';
import type { Renderer } from '../render/renderer';
import { PIXELS_PER_METER } from '../constants';

export type WeaponId = 'fist' | 'bat';

const WEAPON_IMPULSE: Record<WeaponId, number> = {
  fist: 300,
  bat:  800,
};

const WEAPON_RADIUS: Record<WeaponId, number> = {
  fist: 0.5,
  bat:  0.8,
};

export function applyWeapon(
  weaponId: WeaponId,
  clientX: number,
  clientY: number,
  ragdoll: Ragdoll,
  renderer: Renderer,
): void {
  const wx = clientX / PIXELS_PER_METER;
  const wy = clientY / PIXELS_PER_METER;
  const radius = WEAPON_RADIUS[weaponId];
  const impulse = WEAPON_IMPULSE[weaponId];
  let hit = false;

  for (const limb of ragdoll.limbs) {
    const pos  = limb.body.translation();
    const dist = Math.hypot(wx - pos.x, wy - pos.y);
    if (dist < radius) {
      const dx = pos.x - wx;
      const dy = pos.y - wy;
      const len = Math.hypot(dx, dy) || 1;
      const fx = (dx / len) * impulse;
      const fy = (dy / len) * impulse;
      limb.body.applyImpulse({ x: fx, y: fy }, true);
      hit = true;
    }
  }

  if (hit) {
    onHit(ragdoll);
    flashHit(renderer);
  }
}
