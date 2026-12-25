import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

// Exact face normals measured from resources/Dado 6 lados_/Dado 6 lados_.stl
const FACE_NORMALS: Record<number, THREE.Vector3> = {
  1: new THREE.Vector3(0, 0, 1),
  2: new THREE.Vector3(0, -1, 0),
  3: new THREE.Vector3(1, 0, 0),
  4: new THREE.Vector3(0, 1, 0),
  5: new THREE.Vector3(0, 0, -1),
  6: new THREE.Vector3(-1, 0, 0),
};

const FRONT = new THREE.Vector3(0, 0, 1);

export function getTargetQuaternionForFrontFace(face: number): THREE.Quaternion {
  const normal = FACE_NORMALS[face] || FACE_NORMALS[6];
  const q = new THREE.Quaternion();
  if (normal.dot(FRONT) < -0.999) {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  } else {
    q.setFromUnitVectors(normal, FRONT);
  }
  // Slight 3D perspective tilt so beveled edges & sculpted pips pop crisply
  const subtleTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.14, -0.14, 0));
  return subtleTilt.multiply(q);
}

interface SharedDieEngine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  mesh: THREE.Mesh;
  staticSnapshots: Record<number, string>;
}

let enginePromise: Promise<SharedDieEngine> | null = null;

export function getSharedDieEngine(): Promise<SharedDieEngine> {
  if (!enginePromise) {
    enginePromise = new Promise((resolve, reject) => {
      const loader = new STLLoader();
      loader.load(
        '/models/d6.stl',
        (geom) => {
          geom.center();
          geom.computeVertexNormals();
          geom.computeBoundingBox();
          const size = new THREE.Vector3();
          geom.boundingBox?.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z) || 5;
          const s = 1.65 / maxDim;
          geom.scale(s, s, s);

          const hasColors = geom.hasAttribute('color');
          const material = new THREE.MeshStandardMaterial({
            color: hasColors ? 0xffffff : 0xd4d4d8,
            vertexColors: hasColors,
            roughness: 0.38,
            metalness: 0.08,
          });

          const scene = new THREE.Scene();

          // Clean neutral studio lighting preserving the original STL look
          scene.add(new THREE.AmbientLight(0xffffff, 0.72));

          const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
          keyLight.position.set(2.5, 3.5, 4.5);
          scene.add(keyLight);

          const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
          fillLight.position.set(-3, -2, 3);
          scene.add(fillLight);

          const mesh = new THREE.Mesh(geom, material);
          scene.add(mesh);

          const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
          camera.position.set(0, 0, 4.1);
          camera.lookAt(0, 0, 0);

          const renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true,
          });
          renderer.setSize(128, 128);
          renderer.setPixelRatio(1);

          // Pre-render static 3D PNG snapshots for all 6 faces (zero WebGL contexts needed for history!)
          const staticSnapshots: Record<number, string> = {};
          for (let face = 1; face <= 6; face++) {
            mesh.quaternion.copy(getTargetQuaternionForFrontFace(face));
            renderer.render(scene, camera);
            staticSnapshots[face] = renderer.domElement.toDataURL('image/png');
          }

          resolve({ renderer, scene, camera, mesh, staticSnapshots });
        },
        undefined,
        (err) => {
          enginePromise = null;
          reject(err);
        }
      );
    });
  }
  return enginePromise;
}

export function renderDieFrameToCanvas(
  engine: SharedDieEngine,
  targetCanvas: HTMLCanvasElement,
  quaternion: THREE.Quaternion
) {
  engine.mesh.quaternion.copy(quaternion);
  engine.renderer.render(engine.scene, engine.camera);
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(engine.renderer.domElement, 0, 0, targetCanvas.width, targetCanvas.height);
}
