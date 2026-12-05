import { describe, expect, it } from 'vitest';
import {
  DEFAULT_POSE,
  PITCH_MAX,
  PITCH_MIN,
  YAW_LIMIT,
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  applyDrag,
  applyWheel,
  clamp,
  clampPitch,
  clampYaw,
  clampZoom,
  stepInertia,
} from './inspect';

describe('clamp helpers', () => {
  it('clamps into [min, max]', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('clamps yaw to +/- YAW_LIMIT', () => {
    expect(clampYaw(0)).toBe(0);
    expect(clampYaw(10)).toBe(YAW_LIMIT);
    expect(clampYaw(-10)).toBe(-YAW_LIMIT);
  });

  it('clamps pitch to the asymmetric slab/camera limits', () => {
    expect(clampPitch(0)).toBe(0);
    expect(clampPitch(10)).toBe(PITCH_MAX);
    expect(clampPitch(-10)).toBe(PITCH_MIN);
    // The hand can lift further than it can dip (so it never sinks into slab).
    expect(PITCH_MAX).toBeGreaterThan(Math.abs(PITCH_MIN));
  });

  it('clamps zoom distance within limits', () => {
    expect(clampZoom(ZOOM_DEFAULT)).toBe(ZOOM_DEFAULT);
    expect(clampZoom(0)).toBe(ZOOM_MIN);
    expect(clampZoom(99)).toBe(ZOOM_MAX);
    expect(ZOOM_MIN).toBeLessThan(ZOOM_MAX);
  });
});

describe('applyDrag', () => {
  it('rotates from the default pose and stays clamped', () => {
    const next = applyDrag(DEFAULT_POSE, 50, -40);
    expect(next.yaw).toBeGreaterThan(0);
    expect(next.pitch).toBeGreaterThan(0); // dragging up tips fingers up
    expect(Math.abs(next.yaw)).toBeLessThanOrEqual(YAW_LIMIT);
    expect(next.pitch).toBeLessThanOrEqual(PITCH_MAX);
  });

  it('never exceeds the yaw limit no matter how far you drag', () => {
    const next = applyDrag(DEFAULT_POSE, 100000, 0);
    expect(next.yaw).toBe(YAW_LIMIT);
  });

  it('never dips past the slab pitch floor', () => {
    const next = applyDrag(DEFAULT_POSE, 0, 100000);
    expect(next.pitch).toBe(PITCH_MIN);
  });
});

describe('applyWheel', () => {
  it('scroll down zooms out, scroll up zooms in, clamped', () => {
    expect(applyWheel(ZOOM_DEFAULT, 100)).toBeGreaterThan(ZOOM_DEFAULT);
    expect(applyWheel(ZOOM_DEFAULT, -100)).toBeLessThan(ZOOM_DEFAULT);
    expect(applyWheel(ZOOM_MIN, -100000)).toBe(ZOOM_MIN);
    expect(applyWheel(ZOOM_MAX, 100000)).toBe(ZOOM_MAX);
  });
});

describe('stepInertia', () => {
  it('decays angular velocity toward zero over time', () => {
    const start = { yaw: 2, pitch: 1 };
    const step1 = stepInertia(DEFAULT_POSE, start, 0.1, 4.5);
    const step2 = stepInertia(step1.pose, step1.velocity, 0.1, 4.5);
    expect(Math.abs(step2.velocity.yaw)).toBeLessThan(Math.abs(step1.velocity.yaw));
    expect(Math.abs(step1.velocity.yaw)).toBeLessThan(Math.abs(start.yaw));
  });

  it('keeps the coasting pose clamped and zeroes velocity at a limit', () => {
    // Already at the yaw limit, still spinning outward: pose holds, vel dies.
    const pose = { yaw: YAW_LIMIT, pitch: 0 };
    const vel = { yaw: 50, pitch: 0 };
    const stepped = stepInertia(pose, vel, 0.1, 4.5);
    expect(stepped.pose.yaw).toBe(YAW_LIMIT);
    expect(stepped.velocity.yaw).toBe(0);
  });
});
