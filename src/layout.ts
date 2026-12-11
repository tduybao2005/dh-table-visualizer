import { Vector3 } from 'three';
import type { DHChain } from './dh';

export const WORLD_RADIUS = 10; // robot luôn nằm trong bán kính này của cảnh

/** Số {1,2,5}×10^k nhỏ nhất ≥ extent; 0 → 1. */
export function niceScale(extent: number): number {
  if (extent <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(extent));
  const step = [1, 2, 5, 10].find((m) => m * base >= extent * (1 - 1e-9)) ?? 10;
  return step * base;
}

/** Khoảng cách xa nhất tính từ gốc, kể cả điểm gấp khúc của link. */
export function chainExtent(chain: DHChain): number {
  const origins = chain.frames.map((frame) => new Vector3().setFromMatrixPosition(frame));
  const ends = chain.segments.map((segment) => segment.to);
  return Math.max(0, ...[...origins, ...ends].map((point) => point.length()));
}

/** Với mỗi điểm, đếm số điểm đứng trước nằm cùng vị trí. */
export function coincidenceIndex(points: Vector3[], tolerance: number): number[] {
  return points.map((point, i) =>
    points.slice(0, i).filter((other) => other.distanceTo(point) <= tolerance).length);
}
