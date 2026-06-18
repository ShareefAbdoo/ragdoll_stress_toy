import RAPIER from '@dimforge/rapier2d';
import { MAX_THROW_SPEED, PIXELS_PER_METER } from '../constants';
import type { Limb } from '../physics/ragdoll';

interface MouseSample { x: number; y: number; t: number; }

interface DragState {
  body:       RAPIER.RigidBody;
  mouseBody:  RAPIER.RigidBody;   // kinematic cursor body
  mouseJoint: RAPIER.ImpulseJoint;
  targetX:    number;
  targetY:    number;
}

let world: RAPIER.World;
let dragState: DragState | null = null;
let mouseX = 0;
let mouseY = 0;
let mouseDownX = 0;
let mouseDownY = 0;
let draggedThisPress = false;
const DRAG_THRESHOLD_PX = 6;
const mouseHistory: MouseSample[] = [];

export function initMouse(canvas: HTMLCanvasElement, rapierWorld: RAPIER.World): void {
  world = rapierWorld;
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('mouseup',   onUp);
  canvas.addEventListener('mouseleave', onUp);
}

function onDown(e: MouseEvent): void {
  mouseX     = e.clientX / PIXELS_PER_METER;
  mouseY     = e.clientY / PIXELS_PER_METER;
  mouseDownX = e.clientX;
  mouseDownY = e.clientY;
  draggedThisPress = false;
}

function onMove(e: MouseEvent): void {
  mouseX = e.clientX / PIXELS_PER_METER;
  mouseY = e.clientY / PIXELS_PER_METER;
  if (!draggedThisPress) {
    const dx = e.clientX - mouseDownX;
    const dy = e.clientY - mouseDownY;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) draggedThisPress = true;
  }
  if (dragState) {
    dragState.targetX = mouseX;
    dragState.targetY = mouseY;
  }
  const now = performance.now();
  mouseHistory.push({ x: mouseX, y: mouseY, t: now });
  while (mouseHistory.length > 1 && now - mouseHistory[0].t > 80) mouseHistory.shift();
}

function getMouseVelocity(): { x: number; y: number } {
  if (mouseHistory.length < 2) return { x: 0, y: 0 };
  const a = mouseHistory[0];
  const b = mouseHistory[mouseHistory.length - 1];
  const dt = (b.t - a.t) / 1000;
  if (dt < 0.001) return { x: 0, y: 0 };
  return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
}

function onUp(): void {
  if (!dragState) return;

  // Apply tracked mouse velocity so the throw feels natural
  const mv    = getMouseVelocity();
  const speed = Math.hypot(mv.x, mv.y);
  const clamp = speed > MAX_THROW_SPEED ? MAX_THROW_SPEED / speed : 1;
  dragState.body.setLinvel({ x: mv.x * clamp, y: mv.y * clamp }, true);

  // Tear down the mouse joint and cursor body
  world.removeImpulseJoint(dragState.mouseJoint, true);
  world.removeRigidBody(dragState.mouseBody);

  dragState = null;
  mouseHistory.length = 0;
}

export function startDrag(body: RAPIER.RigidBody, worldX: number, worldY: number): void {
  // Kinematic cursor body sits exactly at the click point
  const mouseBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(worldX, worldY),
  );

  // Grab point in the body's local frame
  const pos  = body.translation();
  const rot  = body.rotation();
  const cos  = Math.cos(-rot);
  const sin  = Math.sin(-rot);
  const dx   = worldX - pos.x;
  const dy   = worldY - pos.y;
  const locX = dx * cos - dy * sin;
  const locY = dx * sin + dy * cos;

  // Revolute joint: cursor origin ↔ local grab point on limb.
  // The joint solver pulls the grab point to match the cursor each step.
  const jd         = RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: locX, y: locY });
  const mouseJoint = world.createImpulseJoint(jd, mouseBody, body, true);

  dragState = { body, mouseBody, mouseJoint, targetX: worldX, targetY: worldY };
}

// Called every physics step — moves the cursor body to the latest mouse position
export function applyDragForce(): void {
  if (!dragState) return;
  dragState.mouseBody.setNextKinematicTranslation({
    x: dragState.targetX,
    y: dragState.targetY,
  });
}

export function pickLimb(limbs: Limb[], clientX: number, clientY: number): RAPIER.RigidBody | null {
  const wx = clientX / PIXELS_PER_METER;
  const wy = clientY / PIXELS_PER_METER;
  let closest: RAPIER.RigidBody | null = null;
  let bestDist = 0.6;

  for (const limb of limbs) {
    const pos   = limb.body.translation();
    const d     = Math.hypot(wx - pos.x, wy - pos.y);
    const reach = Math.max(limb.hw, limb.hh) * 2.0;
    if (d < reach && d < bestDist) {
      bestDist = d;
      closest  = limb.body;
    }
  }
  return closest;
}

export function isDragging(): boolean           { return dragState !== null; }
export function wasDraggedThisPress(): boolean  { return draggedThisPress; }
export function getMouseWorld(): { x: number; y: number } { return { x: mouseX, y: mouseY }; }
