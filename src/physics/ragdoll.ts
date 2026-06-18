import RAPIER from '@dimforge/rapier2d';
import {
  COL_RAGDOLL, PIXELS_PER_METER,
  MOTOR_STIFFNESS_IDLE, MOTOR_DAMPING_IDLE,
  MOTOR_STIFFNESS_HIT,  MOTOR_DAMPING_HIT,
  MOTOR_RAMP_SECS, TIMESTEP,
} from '../constants';

export interface Limb {
  name: string;
  body: RAPIER.RigidBody;
  hw: number;
  hh: number;
}

export interface RagdollJoint {
  joint: RAPIER.ImpulseJoint;
  restAngle: number;
  stiffness: number;
  damping: number;
  rampTicks: number;
}

export interface Ragdoll {
  limbs: Limb[];
  joints: RagdollJoint[];
  headRestX: number;  // world-space rest position for the spring
  headRestY: number;
}

const DEG = Math.PI / 180;

const LIMB_DEFS: { name: string; w: number; h: number }[] = [
  { name: 'head',        w: 0.22, h: 0.22 },
  { name: 'torso',       w: 0.28, h: 0.40 },
  { name: 'upper_arm_l', w: 0.12, h: 0.26 },
  { name: 'lower_arm_l', w: 0.10, h: 0.24 },
  { name: 'upper_arm_r', w: 0.12, h: 0.26 },
  { name: 'lower_arm_r', w: 0.10, h: 0.24 },
  { name: 'upper_leg_l', w: 0.14, h: 0.28 },
  { name: 'lower_leg_l', w: 0.12, h: 0.28 },
  { name: 'upper_leg_r', w: 0.14, h: 0.28 },
  { name: 'lower_leg_r', w: 0.12, h: 0.28 },
];

type JointDef = [string, string, [number,number], [number,number], number, number, number];

const JOINT_DEFS: JointDef[] = [
  ['head',        'torso',        [0,  0.11], [0, -0.20],  -30,  30,  0],
  ['torso',       'upper_arm_l',  [-0.14,-0.16],[0,-0.13],  -90, 180,-45],
  ['upper_arm_l', 'lower_arm_l',  [0,  0.13], [0, -0.12], -150,   0,  0],
  ['torso',       'upper_arm_r',  [ 0.14,-0.16],[0,-0.13], -180,  90, 45],
  ['upper_arm_r', 'lower_arm_r',  [0,  0.13], [0, -0.12],    0, 150,  0],
  ['torso',       'upper_leg_l',  [-0.10,0.20],[0, -0.14],  -45,  90,  0],
  ['upper_leg_l', 'lower_leg_l',  [0,  0.14], [0, -0.14],    0, 120,  0],
  ['torso',       'upper_leg_r',  [ 0.10,0.20],[0, -0.14],  -90,  45,  0],
  ['upper_leg_r', 'lower_leg_r',  [0,  0.14], [0, -0.14], -120,   0,  0],
];

export function createRagdoll(world: RAPIER.World): Ragdoll {
  const cx = window.innerWidth  / PIXELS_PER_METER / 2;
  const cy = window.innerHeight / PIXELS_PER_METER * 0.22;

  // Spawn offsets relative to (cx, cy) — no anchor body, head is fully dynamic
  const offsets: Record<string, [number, number]> = {
    head:        [0,    0.00],
    torso:       [0,    0.38],
    upper_arm_l: [-0.22, 0.26],
    lower_arm_l: [-0.22, 0.52],
    upper_arm_r: [ 0.22, 0.26],
    lower_arm_r: [ 0.22, 0.52],
    upper_leg_l: [-0.10, 0.78],
    lower_leg_l: [-0.10, 1.08],
    upper_leg_r: [ 0.10, 0.78],
    lower_leg_r: [ 0.10, 1.08],
  };

  const limbMap = new Map<string, Limb>();

  for (const def of LIMB_DEFS) {
    const [ox, oy] = offsets[def.name];
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(cx + ox, cy + oy)
        .setCcdEnabled(true)
        .setGravityScale(0)
        .setLinearDamping(0.4)
        .setAngularDamping(0.8),
    );
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2)
        .setCollisionGroups(COL_RAGDOLL)
        .setRestitution(0.3)
        .setFriction(0.6)
        .setDensity(80),
      body,
    );
    limbMap.set(def.name, { name: def.name, body, hw: def.w / 2, hh: def.h / 2 });
  }

  const ragdollJoints: RagdollJoint[] = [];

  for (const [nameA, nameB, ancA, ancB, minDeg, maxDeg, restDeg] of JOINT_DEFS) {
    const bodyA = limbMap.get(nameA)!.body;
    const bodyB = limbMap.get(nameB)!.body;

    const jd = RAPIER.JointData.revolute(
      { x: ancA[0], y: ancA[1] },
      { x: ancB[0], y: ancB[1] },
    );
    jd.limitsEnabled = true;
    jd.limits = [minDeg * DEG, maxDeg * DEG];

    const joint = world.createImpulseJoint(jd, bodyA, bodyB, true) as RAPIER.RevoluteImpulseJoint;
    joint.configureMotorPosition(restDeg * DEG, MOTOR_STIFFNESS_IDLE, MOTOR_DAMPING_IDLE);

    ragdollJoints.push({
      joint,
      restAngle: restDeg * DEG,
      stiffness: MOTOR_STIFFNESS_IDLE,
      damping:   MOTOR_DAMPING_IDLE,
      rampTicks: 0,
    });
  }

  return {
    limbs:     Array.from(limbMap.values()),
    joints:    ragdollJoints,
    headRestX: cx,
    headRestY: cy,
  };
}

// Called once per physics step — ramps joint motors back up after a hit
export function stepMotors(ragdoll: Ragdoll): void {
  for (const rj of ragdoll.joints) {
    if (rj.rampTicks > 0) {
      rj.rampTicks--;
      const t = 1 - rj.rampTicks / (MOTOR_RAMP_SECS / TIMESTEP);
      rj.stiffness = MOTOR_STIFFNESS_HIT + (MOTOR_STIFFNESS_IDLE - MOTOR_STIFFNESS_HIT) * t;
      rj.damping   = MOTOR_DAMPING_HIT   + (MOTOR_DAMPING_IDLE   - MOTOR_DAMPING_HIT)   * t;
      (rj.joint as RAPIER.RevoluteImpulseJoint)
        .configureMotorPosition(rj.restAngle, rj.stiffness, rj.damping);
    }
  }
}

// Apply a soft spring + gravity-cancel force on the head to keep the dummy
// floating near the top of the screen instead of falling off.
// Spring on the head — pulls the dummy back to its rest position.
// k=18, b=120 → heavily overdamped (ζ≈3) so it glides back without bouncing.
// Skipped entirely while a limb is grabbed (caller checks isDragging).
export function applyHeadSpring(ragdoll: Ragdoll): void {
  const head = ragdoll.limbs.find(l => l.name === 'head');
  if (!head) return;

  const pos = head.body.translation();
  const vel = head.body.linvel();
  const dx  = ragdoll.headRestX - pos.x;
  const dy  = ragdoll.headRestY - pos.y;

  // k=80 → snappy pull back; b=120 → overdamped so no oscillation on arrival
  head.body.addForce({
    x: dx * 80 - vel.x * 120,
    y: dy * 80 - vel.y * 120,
  }, true);
}

export function onHit(ragdoll: Ragdoll): void {
  const rampTicks = Math.round(MOTOR_RAMP_SECS / TIMESTEP);
  for (const rj of ragdoll.joints) {
    rj.stiffness = MOTOR_STIFFNESS_HIT;
    rj.damping   = MOTOR_DAMPING_HIT;
    rj.rampTicks = rampTicks;
    (rj.joint as RAPIER.RevoluteImpulseJoint)
      .configureMotorPosition(rj.restAngle, MOTOR_STIFFNESS_HIT, MOTOR_DAMPING_HIT);
  }
}

export function resetRagdoll(ragdoll: Ragdoll, world: RAPIER.World): void {
  for (const limb of ragdoll.limbs) world.removeRigidBody(limb.body);
  const fresh = createRagdoll(world);
  ragdoll.limbs     = fresh.limbs;
  ragdoll.joints    = fresh.joints;
  ragdoll.headRestX = fresh.headRestX;
  ragdoll.headRestY = fresh.headRestY;
}
