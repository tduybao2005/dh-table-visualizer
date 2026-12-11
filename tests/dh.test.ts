import { expect, test } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { computeChain } from '../src/dh';

const row = { a: 2, alpha: 90, d: 3, theta: 90 };

const origin = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);
const axis = (m: Matrix4, k: number) => new Vector3().setFromMatrixColumn(m, k);

function expectVec(actual: Vector3, expected: [number, number, number]) {
  actual.toArray().forEach((value, i) => expect(value).toBeCloseTo(expected[i]));
}

test('DH chuẩn', () => {
  const { frames, segments } = computeChain([row], 'standard');
  expectVec(origin(frames[1]), [0, 2, 3]);
  expectVec(axis(frames[1], 0), [0, 1, 0]); // x1
  expectVec(axis(frames[1], 1), [0, 0, 1]); // y1
  expectVec(axis(frames[1], 2), [1, 0, 0]); // z1
  expect(segments.map((s) => s.kind)).toEqual(['d', 'a']); // d trước, theo z0
  expectVec(segments[0].to, [0, 0, 3]);
});

test('DH cải tiến', () => {
  const { frames, segments } = computeChain([row], 'modified');
  expectVec(origin(frames[1]), [2, -3, 0]);
  expectVec(axis(frames[1], 0), [0, 0, 1]);
  expectVec(axis(frames[1], 1), [-1, 0, 0]);
  expectVec(axis(frames[1], 2), [0, -1, 0]);
  expect(segments.map((s) => s.kind)).toEqual(['a', 'd']); // a trước, theo x0
  expectVec(segments[0].to, [2, 0, 0]);
});

test('nhân dồn qua nhiều hàng', () => {
  const r = (theta: number) => ({ a: 1, alpha: 0, d: 0, theta });
  const { frames } = computeChain([r(90), r(-90)], 'standard');
  expectVec(origin(frames[1]), [0, 1, 0]);
  expectVec(origin(frames[2]), [1, 1, 0]);
});

test('bỏ đoạn dài 0, bảng rỗng chỉ còn khung gốc', () => {
  expect(computeChain([{ a: 0, alpha: 90, d: 0, theta: 45 }], 'standard').segments).toEqual([]);
  expect(computeChain([], 'standard').frames).toHaveLength(1);
});
