import { expect, test } from 'vitest';
import { type CylinderGeometry, type Group, type Mesh, PerspectiveCamera, Scene, Vector3 } from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { computeChain, type DHRow } from '../src/dh';
import { buildRobot, disposeRobot } from '../src/robotView';

const robotOf = (...rows: Partial<DHRow>[]) =>
  buildRobot(computeChain(rows.map((r) => ({ a: 0, alpha: 0, d: 0, theta: 0, ...r })), 'standard'));

function labels(robot: Group): CSS2DObject[] {
  const found: CSS2DObject[] = [];
  robot.traverse((object) => {
    if (object instanceof CSS2DObject) found.push(object);
  });
  return found;
}

function expectVec(actual: Vector3, expected: [number, number, number]) {
  actual.toArray().forEach((value, i) => expect(value).toBeCloseTo(expected[i]));
}

test('đủ nhãn đánh số theo hàng', () => {
  const robot = robotOf({ a: 1 }, { a: 1 });
  const text = labels(robot).map((l) => l.element.textContent);
  for (const i of [0, 1, 2]) for (const n of ['O', 'x', 'y', 'z']) expect(text).toContain(n + i);
  expect(text).toContain('Link 1');
  expect(text).toContain('Link 2');
});

test('link d âm đúng hướng, đoạn 0 không vẽ', () => {
  const robot = robotOf({ d: -4 }); // tỉ lệ ×2
  const mesh = robot.getObjectByName('link-1-d') as Mesh<CylinderGeometry>;
  expectVec(mesh.position, [0, 0, -4]);
  expect(mesh.geometry.parameters.height).toBeCloseTo(8);
  expect(robot.getObjectByName('link-1-a')).toBeUndefined();
});

test('khung trùng tâm thì tách nhãn', () => {
  const robot = robotOf({});
  const f = (n: string) => robot.getObjectByName(n)!;
  expect(f('frame-1').userData.axisLength).toBeGreaterThan(f('frame-0').userData.axisLength);
  expect((f('label-O1') as CSS2DObject).center.y).toBeLessThan((f('label-O0') as CSS2DObject).center.y);
});

test('mm hay m đều hiện cùng cỡ', () => {
  for (const a of [400, 0.4]) expect(robotOf({ a }).getObjectByName('frame-1')!.position.x).toBeCloseTo(8);
});

test('disposeRobot gỡ hết nhãn khỏi trang', () => {
  const robot = robotOf({ a: 1 }, { a: 1 });
  const container = document.createElement('div');
  labels(robot).forEach((l) => container.append(l.element));
  expect(container.children.length).toBeGreaterThan(0);
  disposeRobot(robot);
  expect(container.children).toHaveLength(0);
});

test('trục của khung quay theo ma trận DH', () => {
  const frame = robotOf({ a: 2, alpha: 90, theta: 90 }).getObjectByName('frame-1')!;
  expectVec(new Vector3(1, 0, 0).applyQuaternion(frame.quaternion), [0, 1, 0]);
  expectVec(new Vector3(0, 0, 1).applyQuaternion(frame.quaternion), [1, 0, 0]);
});

test('nhãn Link nằm giữa đoạn dài nhất của hàng', () => {
  const robot = robotOf({ a: 8, d: 6 }); // extent 10 → tỉ lệ ×1
  expectVec(robot.getObjectByName('link-label-1')!.position, [4, 0, 6]);
});

/** Vẽ nhãn một lần, nhìn dọc trục y của cảnh: x sang phải, z lên trên. */
function renderFromFront(robot: Group) {
  const camera = new PerspectiveCamera(45, 1, 0.1, 500);
  camera.up.set(0, 0, 1);
  camera.position.set(0, -30, 0);
  camera.lookAt(0, 0, 0);
  const renderer = new CSS2DRenderer();
  renderer.setSize(800, 800);
  renderer.render(new Scene().add(robot), camera);
}

const centerOf = (robot: Group, text: string) =>
  labels(robot).find((l) => l.element.textContent === text)!.center;

test('khung trùng tâm thì nhãn trục né sang bên, không nằm trên mũi tên của khung kia', () => {
  const robot = robotOf({}, { a: 1 });
  renderFromFront(robot);
  for (const i of [0, 1]) {
    expect(centerOf(robot, `z${i}`).x).toBeGreaterThan(1); // trục dựng đứng → nhãn ở bên trái
    expect(centerOf(robot, `x${i}`).y).toBeGreaterThan(1); // trục nằm ngang → nhãn ở bên trên
  }
  expect(centerOf(robot, 'z2').toArray()).toEqual([0.5, 0.5]); // đứng riêng thì ở đầu mũi tên
});

test('nhãn Link né sang bên, không đè lên link', () => {
  const upright = robotOf({ d: 4 });
  renderFromFront(upright);
  expect(centerOf(upright, 'Link 1').x).toBeGreaterThan(1);
  const flat = robotOf({ a: 4 });
  renderFromFront(flat);
  expect(centerOf(flat, 'Link 1').y).toBeGreaterThan(1);
});

test('khung gần trùng tâm cũng tách nhãn', () => { // 4 so với 400: hai tâm gần như chồng lên nhau
  const robot = robotOf({ d: 4 }, { a: 400 });
  const f = (n: string) => robot.getObjectByName(n) as CSS2DObject;
  expect(f('label-O1').center.y).toBeLessThan(f('label-O0').center.y);
});
