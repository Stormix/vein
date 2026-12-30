import { EYE } from './web';

/** How far the last ring leans back, in radians. */
export const GROUND_TILT = 1.17;
/** Where on that ring the thread down the page lands. */
export const LANDING = -Math.PI / 3;

export function groundFit(width: number, height: number): { R: number; center: [number, number] } {
  const R = Math.max(width * 0.6, 400);
  return { R, center: [width / 2, height + R * 0.04] };
}

/** The landing point in pixels, inside a section of this size. The same sum as Web.place() with only the backward tilt. */
export function landingPoint(width: number, height: number): [number, number] {
  const { R, center } = groundFit(width, height);
  const x = Math.cos(LANDING);
  const y = Math.sin(LANDING);
  const scale = (R * EYE) / (EYE - y * Math.sin(GROUND_TILT));
  return [center[0] + x * scale, center[1] + y * Math.cos(GROUND_TILT) * scale];
}
