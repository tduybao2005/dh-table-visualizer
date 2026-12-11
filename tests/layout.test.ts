import { expect, test } from 'vitest';
import { Vector3 } from 'three';
import { computeChain } from '../src/dh';
import { chainExtent, coincidenceIndex, niceScale } from '../src/layout';

test('niceScale', () => {
  for (const [x, y] of [[0, 1], [0.42, 0.5], [7.3, 10], [500, 500], [1200, 2000]])
    expect(niceScale(x)).toBeCloseTo(y);
});

test('coincidenceIndex', () => {
  const O = new Vector3(), P = new Vector3(1, 0, 0);
  expect(coincidenceIndex([O, O, P, O], 1e-6)).toEqual([0, 1, 0, 2]);
});

test('chainExtent tính cả điểm gấp khúc', () => {
  // Tâm xa nhất cách gốc 5, nhưng hàng 2 gấp khúc tại (5, 0, 3) rồi mới về (0, 0, 3).
  const chain = computeChain([
    { a: 5, alpha: 0, d: 0, theta: 0 },
    { a: -5, alpha: 0, d: 3, theta: 0 },
  ], 'standard');
  expect(chainExtent(chain)).toBeCloseTo(Math.sqrt(34));
  expect(chainExtent(computeChain([], 'standard'))).toBe(0);
});
