import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { DHChain, LinkSegment } from './dh';
import { chainExtent, coincidenceIndex, niceScale, WORLD_RADIUS } from './layout';

export const LINK_COLORS: string[] = [
  '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#14b8a6', '#a855f7',
];

const AXES = [
  { name: 'x', color: '#ef4444', direction: new Vector3(1, 0, 0) },
  { name: 'y', color: '#22c55e', direction: new Vector3(0, 1, 0) },
  { name: 'z', color: '#3b82f6', direction: new Vector3(0, 0, 1) },
];

// Mọi kích thước dưới đây tính theo đơn vị của cảnh, không phụ thuộc đơn vị trong bảng.
const ORIGIN_RADIUS = 0.16;
const ORIGIN_COLOR = '#e5e7eb';
const AXIS_LENGTH = 1.2;
const AXIS_RADIUS = 0.04;
const ARROW_RADIUS = 0.11;
const ARROW_LENGTH = 0.3;
const AXIS_LABEL_GAP = 0.2;
const LINK_RADIUS = 0.14;
const LINK_OPACITY = 0.45;
const COINCIDENT_TOLERANCE = 2 * ORIGIN_RADIUS; // hai quả cầu tâm chạm nhau thì nhãn cũng đè nhau

const CYLINDER_AXIS = new Vector3(0, 1, 0); // trụ và nón của Three.js dựng dọc trục y

/** Dựng mô hình có đánh số từ chuỗi khung; vị trí được co giãn cho vừa cảnh. */
export function buildRobot(chain: DHChain): Group {
  const scale = WORLD_RADIUS / niceScale(chainExtent(chain));
  const robot = new Group();

  const origins = chain.frames.map((frame) =>
    new Vector3().setFromMatrixPosition(frame).multiplyScalar(scale));
  const stacking = coincidenceIndex(origins, COINCIDENT_TOLERANCE);

  chain.frames.forEach((matrix, i) => {
    const shared = origins.some((other, j) =>
      j !== i && other.distanceTo(origins[i]) <= COINCIDENT_TOLERANCE);
    const frame = buildFrame(i, stacking[i], shared);
    frame.position.copy(origins[i]);
    frame.quaternion.setFromRotationMatrix(matrix);
    robot.add(frame);
  });

  const segmentsByRow = new Map<number, LinkSegment[]>();
  for (const segment of chain.segments) {
    robot.add(buildLink(segment, scale));
    segmentsByRow.set(segment.row, [...(segmentsByRow.get(segment.row) ?? []), segment]);
  }
  for (const [row, segments] of segmentsByRow) robot.add(buildLinkLabel(row, segments, scale));

  return robot;
}

/** Huỷ mô hình: gỡ nhãn khỏi trang (Three.js không tự làm) và giải phóng bộ nhớ GPU. */
export function disposeRobot(group: Group): void {
  group.removeFromParent();
  group.traverse((object) => {
    if (object instanceof CSS2DObject) object.element.remove();
    if (object instanceof Mesh) {
      object.geometry.dispose();
      (object.material as Material).dispose();
    }
  });
}

/**
 * Khung i: tâm O, ba trục và nhãn. `stack` là số khung trước đó trùng tâm với nó,
 * `shared` cho biết có khung nào khác (trước hay sau) trùng tâm không.
 */
function buildFrame(i: number, stack: number, shared: boolean): Object3D {
  const frame = new Group();
  const axisLength = AXIS_LENGTH * (1 + 0.3 * stack);
  frame.name = `frame-${i}`;
  frame.userData.axisLength = axisLength;

  frame.add(new Mesh(
    new SphereGeometry(ORIGIN_RADIUS, 24, 16),
    new MeshStandardMaterial({ color: ORIGIN_COLOR }),
  ));

  const originLabel = createLabel('O', i, 'label-origin');
  originLabel.name = `label-O${i}`;
  originLabel.center.y = -0.3 - 1.1 * stack;
  frame.add(originLabel);

  for (const { name, color, direction } of AXES) {
    frame.add(buildArrow(direction, axisLength, color));
    const label = createLabel(name, i, 'label-axis');
    label.element.style.color = color;
    label.position.copy(direction).multiplyScalar(axisLength + (shared ? 0 : AXIS_LABEL_GAP));
    if (shared) keepBeside(label, new Vector3()); // kẻo mũi tên của khung kia đè lên
    frame.add(label);
  }
  return frame;
}

function buildArrow(direction: Vector3, length: number, color: string): Object3D {
  const shaftLength = length - ARROW_LENGTH;
  const shaft = new Mesh(new CylinderGeometry(AXIS_RADIUS, AXIS_RADIUS, shaftLength, 12), axisMaterial(color));
  shaft.position.y = shaftLength / 2;
  const tip = new Mesh(new ConeGeometry(ARROW_RADIUS, ARROW_LENGTH, 16), axisMaterial(color));
  tip.position.y = shaftLength + ARROW_LENGTH / 2;
  shaft.renderOrder = tip.renderOrder = 1;

  const arrow = new Group().add(shaft, tip);
  arrow.quaternion.setFromUnitVectors(CYLINDER_AXIS, direction);
  return arrow;
}

/** `transparent` cùng `renderOrder` 1 để trục vẽ sau link trong suốt, không bị link pha mất màu. */
function axisMaterial(color: string): MeshBasicMaterial {
  return new MeshBasicMaterial({ color, transparent: true });
}

function buildLink(segment: LinkSegment, scale: number): Object3D {
  const span = segment.to.clone().sub(segment.from);
  const mesh = new Mesh(
    new CylinderGeometry(LINK_RADIUS, LINK_RADIUS, span.length() * scale, 24),
    new MeshStandardMaterial({
      color: linkColor(segment.row),
      transparent: true,
      opacity: LINK_OPACITY,
      depthWrite: false, // để vẫn thấy trục nằm trong link
    }),
  );
  mesh.name = `link-${segment.row}-${segment.kind}`;
  mesh.position.copy(midpoint(segment, scale));
  mesh.quaternion.setFromUnitVectors(CYLINDER_AXIS, span.normalize());
  return mesh;
}

function buildLinkLabel(row: number, segments: LinkSegment[], scale: number): CSS2DObject {
  const length = (segment: LinkSegment) => segment.from.distanceTo(segment.to);
  const longest = segments.reduce((best, segment) => (length(segment) > length(best) ? segment : best));

  const element = document.createElement('div');
  element.className = 'label label-link';
  element.textContent = `Link ${row}`;
  element.style.color = linkColor(row);

  const label = new CSS2DObject(element);
  label.name = `link-label-${row}`;
  label.position.copy(midpoint(longest, scale));
  keepBeside(label, longest.from.clone().multiplyScalar(scale));
  return label;
}

function createLabel(letter: string, i: number, className: string): CSS2DObject {
  const element = document.createElement('div');
  element.className = `label ${className}`;
  const sub = document.createElement('sub');
  sub.textContent = String(i);
  element.append(letter, sub);
  return new CSS2DObject(element);
}

/** Mỗi lần vẽ, đẩy nhãn sang bên trái của hướng `from` → nhãn như nhìn thấy trên màn hình. */
function keepBeside(label: CSS2DObject, from: Vector3): void {
  label.onBeforeRender = (_renderer, _scene, camera) => {
    const base = from.clone().applyMatrix4(label.parent!.matrixWorld).project(camera);
    const direction = new Vector3().setFromMatrixPosition(label.matrixWorld).project(camera).sub(base);
    const [scaleX, , , , , scaleY] = camera.projectionMatrix.elements;
    direction.x *= scaleY / scaleX; // bù tỉ lệ khung hình
    direction.setZ(0).normalize();
    // `center` tính theo cỡ nhãn: x tăng thì nhãn sang trái, y tăng thì nhãn lên trên.
    label.center.set(0.5 + 0.8 * direction.y, 0.5 + 1.1 * direction.x);
  };
}

function midpoint(segment: LinkSegment, scale: number): Vector3 {
  return segment.from.clone().add(segment.to).multiplyScalar(scale / 2);
}

function linkColor(row: number): string {
  return LINK_COLORS[(row - 1) % LINK_COLORS.length];
}
