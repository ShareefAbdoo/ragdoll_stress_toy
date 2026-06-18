import RAPIER from '@dimforge/rapier2d';
import { COL_ENV, PIXELS_PER_METER } from '../constants';

export function createWorld(): RAPIER.World {
  const world = new RAPIER.World({ x: 0.0, y: 9.81 });

  const W = window.innerWidth  / PIXELS_PER_METER;
  const H = window.innerHeight / PIXELS_PER_METER;
  const T = 0.1; // thickness

  const walls: [number, number, number, number][] = [
    [W / 2, H + T / 2, W / 2, T],     // floor
    [W / 2, -T / 2,    W / 2, T],     // ceiling
    [-T / 2, H / 2,    T, H],         // left
    [W + T / 2, H / 2, T, H],         // right
  ];

  for (const [x, y, hw, hh] of walls) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y));
    const col  = RAPIER.ColliderDesc.cuboid(hw, hh).setCollisionGroups(COL_ENV);
    world.createCollider(col, body);
  }

  return world;
}
