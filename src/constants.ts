export const PIXELS_PER_METER = 50;
export const TIMESTEP = 1 / 60;
export const MAX_DELTA = 5 * TIMESTEP;
export const MAX_THROW_SPEED = 20;     // m/s
export const THROW_MULTIPLIER = 1.0;

export const DRAG_STIFFNESS = 500;
export const DRAG_DAMPING   = 50;
export const DRAG_MAX_FORCE = 1000;

export const MOTOR_STIFFNESS_IDLE = 200;
export const MOTOR_DAMPING_IDLE   = 20;
export const MOTOR_STIFFNESS_HIT  = 10;
export const MOTOR_DAMPING_HIT    = 2;
export const MOTOR_RAMP_SECS      = 2.0;

// Rapier collision groups (high 16 = membership, low 16 = filter)
export const COL_RAGDOLL = 0x00010002; // member group1, collides group2
export const COL_ENV     = 0x00020001; // member group2, collides group1

export const CANVAS_W = window.innerWidth;
export const CANVAS_H = window.innerHeight;
