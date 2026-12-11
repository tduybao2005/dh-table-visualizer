import {
  AmbientLight,
  Color,
  DirectionalLight,
  GridHelper,
  type Group,
  MathUtils,
  Object3D,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { WORLD_RADIUS } from './layout';
import { disposeRobot } from './robotView';

export interface SceneView { setRobot(group: Group): void; resetCamera(): void } // setRobot tự huỷ mô hình cũ

const FIELD_OF_VIEW = 45;
const CAMERA_POSITION = new Vector3(18, -18, 14);
const CAMERA_TARGET = new Vector3(0, 0, 2);

export function createScene(container: HTMLElement): SceneView {
  Object3D.DEFAULT_UP.set(0, 0, 1); // phải đặt trước khi tạo camera
  const scene = new Scene();
  scene.background = new Color('#0b1120');

  const size = 2 * WORLD_RADIUS;
  const grid = new GridHelper(size, size, '#64748b', '#1e293b');
  grid.rotation.x = Math.PI / 2; // lưới của Three.js nằm trên mặt xz, đưa về mặt xy
  scene.add(grid);

  const sun = new DirectionalLight('#ffffff', 2);
  sun.position.set(10, -15, 20);
  scene.add(new AmbientLight('#ffffff', 1.5), sun);

  const renderer = new WebGLRenderer({ antialias: true });
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'scene-labels';
  container.append(renderer.domElement, labelRenderer.domElement);

  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 500);
  camera.position.copy(CAMERA_POSITION);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(CAMERA_TARGET);
  controls.update();
  controls.saveState();

  function render() {
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (width === 0 || height === 0) return;
    camera.aspect = width / height;
    // Khung cao hơn rộng thì mở góc dọc, để góc ngang không hẹp hơn 45°.
    const halfAngle = MathUtils.degToRad(FIELD_OF_VIEW / 2);
    camera.fov = 2 * MathUtils.radToDeg(Math.atan(Math.tan(halfAngle) / Math.min(1, camera.aspect)));
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    labelRenderer.setSize(width, height);
    render();
  }

  controls.addEventListener('change', render);
  new ResizeObserver(resize).observe(container);
  resize();

  let robot: Group | null = null;
  return {
    setRobot(group) {
      if (robot) disposeRobot(robot);
      robot = group;
      scene.add(group);
      render();
    },
    resetCamera() {
      controls.reset();
    },
  };
}
