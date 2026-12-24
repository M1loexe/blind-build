import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildCar } from './car.js';
import { tunnelEnvironment, studioEnvironment, wetFloor, mirrored } from './stage.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 100);
const tunnel = tunnelEnvironment(renderer), studio = studioEnvironment(renderer);
const car = buildCar(), mirror = mirrored(car), floor = wetFloor();
scene.add(car, mirror, floor);
car.userData.wires.material.color.set(0xe4e1d6);

const controls = new OrbitControls(camera, canvas);
controls.target.set(-.05, .62, 0); controls.enableDamping = true; controls.minDistance = 3.2; controls.maxDistance = 14; controls.maxPolarAngle = 1.54; controls.enablePan = false;

export function setStage(s) {
  car.setStage(s);
  // The mirror image shares materials with the car, so only its visibility has to follow.
  const a = [], b = []; car.traverse(o => a.push(o)); mirror.children[0].traverse(o => b.push(o));
  a.forEach((o, i) => { b[i].visible = o.visible; if (o.isMesh) b[i].material = o.material; });
  const lit = s === 'paint';
  scene.environment = lit ? tunnel : studio; scene.environmentIntensity = lit ? 1.15 : .62; scene.background = new THREE.Color(lit ? 0x050607 : 0x2b2d30);
  floor.visible = mirror.visible = lit;
  document.querySelectorAll('nav button').forEach(x => x.setAttribute('aria-pressed', x.dataset.s === s));
}
document.querySelectorAll('nav button').forEach(x => x.addEventListener('click', () => setStage(x.dataset.s)));

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.position.set(6.4, 1.75, 5.2).multiplyScalar(Math.max(1, 1.25 / camera.aspect)); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize(); setStage('paint');
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

window.app = { THREE, renderer, scene, camera, controls, car, mirror, floor, setStage };
