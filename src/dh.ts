import { MathUtils, Matrix4, Vector3 } from 'three';

export type Convention = 'standard' | 'modified';
export interface DHRow { a: number; alpha: number; d: number; theta: number } // góc: độ
export interface LinkSegment { row: number; kind: 'a' | 'd'; from: Vector3; to: Vector3 }
export interface DHChain { frames: Matrix4[]; segments: LinkSegment[] } // frames[0] = đơn vị

const MIN_SEGMENT_LENGTH = 1e-9;

/** Ma trận biến đổi từ khung i-1 sang khung i. */
export function linkMatrix(row: DHRow, convention: Convention): Matrix4 {
  const alpha = MathUtils.degToRad(row.alpha);
  const theta = MathUtils.degToRad(row.theta);
  const rx = new Matrix4().makeRotationX(alpha);
  const rz = new Matrix4().makeRotationZ(theta);
  const tx = new Matrix4().makeTranslation(row.a, 0, 0);
  const tz = new Matrix4().makeTranslation(0, 0, row.d);
  return convention === 'standard'
    ? rz.multiply(tz).multiply(tx).multiply(rx)
    : rx.multiply(tx).multiply(rz).multiply(tz);
}

/** Khung của mọi hàng trong hệ gốc, kèm các đoạn link gấp khúc theo d và a. */
export function computeChain(rows: DHRow[], convention: Convention): DHChain {
  const frames = [new Matrix4()];
  const segments: LinkSegment[] = [];

  rows.forEach((row, index) => {
    const prev = frames[index];
    const next = prev.clone().multiply(linkMatrix(row, convention));
    frames.push(next);

    const start = new Vector3().setFromMatrixPosition(prev);
    const end = new Vector3().setFromMatrixPosition(next);
    // Chuẩn đi dọc z của khung trước rồi mới tới a; cải tiến thì ngược lại.
    const bend = convention === 'standard'
      ? new Vector3().setFromMatrixColumn(prev, 2).multiplyScalar(row.d).add(start)
      : new Vector3().setFromMatrixColumn(prev, 0).multiplyScalar(row.a).add(start);
    const [first, second] = convention === 'standard' ? (['d', 'a'] as const) : (['a', 'd'] as const);

    for (const [kind, from, to] of [[first, start, bend], [second, bend, end]] as const) {
      if (from.distanceTo(to) >= MIN_SEGMENT_LENGTH) {
        segments.push({ row: index + 1, kind, from: from.clone(), to: to.clone() });
      }
    }
  });

  return { frames, segments };
}
