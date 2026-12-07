import { interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";

const clampOpts = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0 to 1 between two frames, clamped. */
export const ramp = (frame: number, from: number, to: number): number => interpolate(frame, [from, to], [0, 1], clampOpts);

/** Smooth in-out version of ramp. */
export const ease = (frame: number, from: number, to: number): number => {
  const t = ramp(frame, from, to);
  return t * t * (3 - 2 * t);
};

/** Value along keyframes [[frame, value], ...] (frames strictly increasing), clamped at both ends. */
export const keys = (frame: number, k: [number, number][]): number =>
  interpolate(frame, k.map((p) => p[0]), k.map((p) => p[1]), clampOpts);

/** Smooth spring (damping 200: no bounce) that starts at `delay`. Call inside a component. */
export const useAppear = (): ((delay?: number) => number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (delay = 0) => spring({ frame: frame - delay, fps, config: { damping: 200 } });
};

/** Blue to purple to red as t goes 0 to 1 (a platform flipping from partner to rival). */
export const flipColor = (t: number, a: string, mid: string, b: string): string => interpolateColors(t, [0, 0.5, 1], [a, mid, b]);
