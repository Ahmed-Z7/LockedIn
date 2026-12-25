import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { drawIcon, drawReel, REEL_KINDS, type IconName } from './paint';

/** Everything the scene shows, as numbers. The site eases between looks; the video sets them frame by frame. */
export type Look = {
  /** Scrolling videos around the viewer: how visible they are, and how fast they fly. */
  storm: number;
  stormSpeed: number;
  /** 0 = scattered dust, 1 = gathered in the shape of the octopus. */
  gather: number;
  dust: number;
  /** How much of the solid octopus is there. */
  body: number;
  eyes: number;
  /** Side tentacles rise to hold the feature panels. */
  reach: number;
  panels: number;
  padlock: number;
  /** 0 = open, 1 = locked. */
  shut: number;
  floor: number;
  x: number;
  y: number;
  scale: number;
  turn: number;
  camX: number;
  camY: number;
  camZ: number;
  lookY: number;
};

export type StagePhase = 'gate' | 'feed' | 'overload' | 'dark' | 'form' | 'ready' | 'lock' | 'dive' | 'solution' | 'home' | 'homeLocked' | 'hidden';

const BASE: Look = {
  storm: 0, stormSpeed: 0.4, gather: 0, dust: 0, body: 0, eyes: 0, reach: 0, panels: 0, padlock: 0, shut: 0, floor: 0,
  x: 0, y: 0, scale: 1, turn: 0, camX: 0, camY: 0.55, camZ: 7.4, lookY: 0.15,
};

export const LOOKS: Record<StagePhase, Look> = {
  gate: { ...BASE, body: 1, eyes: 0.35, floor: 0.7, storm: 0.16, stormSpeed: 0.25, y: 0.16, camZ: 9.2 },
  feed: { ...BASE, storm: 1, stormSpeed: 1.5 },
  overload: { ...BASE, storm: 1, stormSpeed: 5, camZ: 6 },
  dark: { ...BASE, storm: 0, stormSpeed: 0, dust: 0.5 },
  form: { ...BASE, dust: 1, gather: 1, floor: 0.6, y: 0.3 },
  ready: { ...BASE, body: 1, eyes: 1, floor: 1, storm: 0.45, stormSpeed: 0.5, y: 0.3, camZ: 8 },
  lock: { ...BASE, body: 1, eyes: 1, floor: 1, padlock: 1, shut: 1, reach: 0.75, y: 0.3, camZ: 8 },
  dive: { ...BASE, body: 1, eyes: 1, floor: 1, padlock: 1, shut: 1, reach: 0.75, y: 0.3, camZ: 1.6, camY: 0.9, lookY: 0.9 },
  solution: { ...BASE, body: 1, eyes: 1, floor: 1, reach: 1, panels: 1 },
  home: { ...BASE, body: 1, eyes: 1, floor: 1, padlock: 1, reach: 0.75, y: 0.1, camZ: 7, lookY: 0.3 },
  homeLocked: { ...BASE, body: 1, eyes: 1, floor: 1, padlock: 1, shut: 1, reach: 0.75, y: 0.1, camZ: 6.7, lookY: 0.3 },
  hidden: { ...BASE },
};

export const PANEL_ICONS: IconName[] = ['lock', 'brain', 'cards', 'calendar', 'trophy', 'people'];

const ARMS = 8;
const RINGS = 72;
const SIDES = 14;
const REELS = 72;
const DUST = 9000;
const FORM_SECONDS = 3.2;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Repeatable randomness, so the video renders the same on every run. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

type Skin = { uBody: { value: number }; uRim: { value: THREE.Color }; uRimPower: { value: number } };

/** Glossy violet skin with a neon rim, which can dissolve into the dust it is made of. */
function skinMaterial(shared: Skin, options: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.12, ...options });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSpot; uniform float uBody; uniform vec3 uRim; uniform float uRimPower;
        float speck(vec3 p) { return fract(sin(dot(floor(p * 22.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`,
      )
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (speck(vSpot) > uBody * 1.02) discard;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rim = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
        totalEmissiveRadiance += uRim * rim * uRimPower;
        totalEmissiveRadiance += vec3(0.45, 0.6, 1.0) * smoothstep(0.82, 1.0, speck(vSpot) / max(uBody, 0.001)) * (1.0 - uBody) * 2.0;`,
      );
  };
  return material;
}

function canvasTexture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function glowTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (context) => {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
  });
}

function roundedRect(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = width / 2;
  const y = height / 2;
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y).quadraticCurveTo(x, -y, x, -y + radius);
  shape.lineTo(x, y - radius).quadraticCurveTo(x, y, x - radius, y);
  shape.lineTo(-x + radius, y).quadraticCurveTo(-x, y, -x, y - radius);
  shape.lineTo(-x, -y + radius).quadraticCurveTo(-x, -y, -x + radius, -y);
  return shape;
}

type Reel = { angle: number; radius: number; offset: number; pace: number; tilt: number; mesh: THREE.InstancedMesh; index: number };
type Arm = { mesh: THREE.Mesh; positions: THREE.BufferAttribute; normals: THREE.BufferAttribute; angle: number; tip: THREE.Vector3; length: number };

export class OctopusStage {
  readonly look: Look = { ...LOOKS.gate };
  onPhaseEnd: ((phase: StagePhase) => void) | null = null;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  private readonly octopus = new THREE.Group();
  private readonly arms: Arm[] = [];
  private readonly suckers: THREE.InstancedMesh;
  private readonly eyes: THREE.Group[] = [];
  private readonly eyeGlows: THREE.Sprite[] = [];
  private readonly reels: Reel[] = [];
  private readonly reelMeshes: THREE.InstancedMesh[] = [];
  private readonly panels: THREE.Group[] = [];
  private readonly padlock = new THREE.Group();
  private readonly shackle = new THREE.Group();
  private readonly floor = new THREE.Group();
  private readonly dust: THREE.Points;
  private readonly dustSpots: { arm: number; ring: number; side: number; head: THREE.Vector3 | null }[] = [];
  private readonly dustHome: Float32Array;
  private readonly skin: Skin = { uBody: { value: 1 }, uRim: { value: new THREE.Color('#7a5cff') }, uRimPower: { value: 1.5 } };
  private readonly head: THREE.Mesh;

  private phase: StagePhase = 'gate';
  private phaseAt = 0;
  private isPhaseDone = false;
  private picked = 0;
  private stormDistance = 0;
  private isLight = false;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private drag: { x: number; y: number } | null = null;
  private spin = 0;
  private spinSpeed = 0;
  private pointer = { x: 0, y: 0 };
  private readonly calm: boolean;

  constructor(canvas: HTMLCanvasElement, calm = false, options: { pixelRatio?: number; keep?: boolean } = {}) {
    this.calm = calm;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: options.keep });
    this.renderer.setPixelRatio(options.pixelRatio ?? Math.min(window.devicePixelRatio, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    const environment = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    environment.dispose();

    const key = new THREE.DirectionalLight('#cbb8ff', 2.3);
    key.position.set(1.5, 5, 5);
    const left = new THREE.PointLight('#2f7bff', 40, 14);
    left.position.set(-4, 1.5, 1.5);
    const right = new THREE.PointLight('#c43dff', 40, 14);
    right.position.set(4, 1, 1);
    const under = new THREE.PointLight('#4b5dff', 14, 8);
    under.position.set(0, -1, 2.5);
    this.scene.add(key, left, right, under);

    this.head = this.buildHead();
    this.buildArms();
    this.suckers = this.buildSuckers();
    this.buildFloor();
    this.buildReels();
    this.buildPanels();
    this.buildPadlock();
    this.scene.add(this.octopus);

    this.dustHome = new Float32Array(DUST * 3);
    this.dust = this.buildDust();
    this.resize();
  }

  /** Compiles everything up front, so the first tap does not stutter. */
  prepare(): void {
    this.render(0);
    this.renderer.compile(this.scene, this.camera);
  }

  start(): void {
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      const delta = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(delta);
    };
    this.last = performance.now();
    this.frame = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  setPhase(phase: StagePhase): void {
    if (phase === this.phase) return;
    this.phase = phase;
    this.phaseAt = this.clock;
    this.isPhaseDone = false;
    if (phase === 'solution') {
      this.look.camZ = Math.max(this.look.camZ, 6);
      this.spin = 0;
    }
    if (phase === 'hidden') this.stop();
    else if (!this.frame) this.start();
  }

  pick(index: number): void {
    this.picked = index;
  }

  setLight(isLight: boolean): void {
    this.isLight = isLight;
    this.skin.uRimPower.value = isLight ? 0.5 : 1.5;
    this.scene.environmentIntensity = isLight ? 0.85 : 0.42;
    this.floor.children.forEach((part) => {
      const material = (part as THREE.Mesh).material as THREE.MeshBasicMaterial;
      material.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      material.color.set(isLight ? '#6059d2' : '#8f7bff');
      material.needsUpdate = true;
    });
  }

  /** The octopus looks where the visitor points. */
  watch(x: number, y: number): void {
    this.pointer = { x: (x / window.innerWidth) * 2 - 1, y: (y / window.innerHeight) * 2 - 1 };
    if (!this.drag) return;
    const move = (x - this.drag.x) * 0.008;
    this.spin += move;
    this.spinSpeed = move;
    this.drag = { x, y };
  }

  grab(x: number, y: number): void {
    this.drag = { x, y };
  }

  release(): void {
    this.drag = null;
  }

  readonly resize = (): void => {
    const canvas = this.renderer.domElement;
    const width = canvas.clientWidth || canvas.width || 1;
    const height = canvas.clientHeight || canvas.height || 1;
    this.setSize(width, height);
  };

  setSize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.stop();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      materials.forEach((material) => {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      });
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  private step(delta: number): void {
    this.clock += delta;
    const target = this.target();
    const age = this.clock - this.phaseAt;
    const pace = this.calm ? 40 : this.phase === 'dive' ? 5 : 3.2;
    const ease = 1 - Math.exp(-delta * pace);
    for (const name of Object.keys(target) as (keyof Look)[]) this.look[name] = mix(this.look[name], target[name], ease);

    if (this.phase === 'form') {
      // Dust gathers first, then the skin closes over it and the eyes open.
      this.look.gather = this.calm ? 1 : smooth(0, 2.1, age);
      this.look.body = this.calm ? 1 : smooth(1.7, 2.9, age);
      this.look.dust = 1 - smooth(2.4, FORM_SECONDS, age) * 0.75;
      this.look.eyes = smooth(2.6, FORM_SECONDS, age);
      if (!this.isPhaseDone && age > FORM_SECONDS) {
        this.isPhaseDone = true;
        this.onPhaseEnd?.('form');
      }
    }
    if (this.phase === 'lock') this.look.shut = this.calm ? 1 : smooth(0.75, 0.95, age);

    if (!this.drag) {
      this.spinSpeed *= 0.94;
      this.spin += this.spinSpeed;
      this.spin *= 1 - ease * 0.25;
    }
    this.render(this.clock, delta);
  }

  /** The look of the current phase, fitted to the shape of the window. */
  private target(): Look {
    const look = { ...LOOKS[this.phase] };
    const isTall = this.camera.aspect < 1;
    if (this.phase === 'solution') {
      if (isTall) Object.assign(look, { y: 1.3, scale: 0.68, camZ: 10.6 });
      else Object.assign(look, { x: -2.32, y: 0.02, scale: 0.8, camZ: 8 * Math.max(1, 1.97 / this.camera.aspect) });
    } else if (this.phase === 'home' || this.phase === 'homeLocked') {
      look.camZ *= Math.max(1, 1.08 / this.camera.aspect);
    } else if (isTall && this.phase !== 'dive') {
      look.camZ += 3.4;
      look.y += 0.35;
    }
    return look;
  }

  /** Draws one moment. `delta` moves the scrolling videos along. */
  render(time: number, delta = 0): void {
    const { look } = this;
    const move = this.calm ? 0 : time;
    this.skin.uBody.value = look.body;

    this.octopus.position.set(look.x, look.y + Math.sin(move * 1.1) * 0.06, 0);
    this.octopus.scale.setScalar(look.scale);
    this.octopus.rotation.y = look.turn + this.spin + this.pointer.x * 0.16;
    this.octopus.rotation.x = this.pointer.y * 0.05;
    this.octopus.visible = look.body > 0.01;
    this.head.scale.set(1, 1 + Math.sin(move * 1.7) * 0.018, 1);

    this.moveArms(move);
    this.moveEyes(move);
    this.moveReels(move, delta);
    this.movePanels(move);
    this.movePadlock();
    this.moveDust(move);

    this.floor.position.set(look.x, look.y - 0.86 * look.scale, 0);
    this.floor.scale.setScalar(look.scale * mix(0.6, 1, look.floor));
    this.floor.children.forEach((part, index) => {
      part.rotation.z = move * (index % 2 ? -0.12 : 0.09);
      ((part as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = look.floor * (this.isLight ? 0.45 : 0.75);
    });
    this.floor.visible = look.floor > 0.01;

    this.camera.position.set(look.camX, look.camY, look.camZ);
    this.camera.lookAt(look.camX * 0.3, look.lookY, 0);
    this.renderer.render(this.scene, this.camera);
  }

  /** Where feature panel `index` is on screen, from 0 to 1. */
  panelSpot(index: number): { x: number; y: number } {
    const spot = this.panels[index].getWorldPosition(new THREE.Vector3()).project(this.camera);
    return { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 };
  }

  private buildHead(): THREE.Mesh {
    const geometry = new THREE.SphereGeometry(0.98, 72, 56);
    const spots = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < spots.count; i++) {
      const x = spots.getX(i);
      const y = spots.getY(i);
      const z = spots.getZ(i);
      const low = smooth(0.25, -0.95, y);
      const narrow = 1 - low * 0.42;
      // A slight brow over the eyes gives the determined face of the mascot.
      const brow = Math.exp(-((y + 0.02) ** 2) / 0.02) * smooth(0.3, 0.9, z) * 0.06;
      spots.setXYZ(i, x * narrow, y * (y > 0 ? 1.18 : 1.05) + 0.95, z * narrow * 0.96 + brow);
    }
    geometry.computeVertexNormals();
    const random = seeded(7);
    const map = canvasTexture(1024, 512, (context) => {
      const shade = context.createLinearGradient(0, 0, 0, 512);
      shade.addColorStop(0, '#8a5cff');
      shade.addColorStop(0.45, '#6a35e6');
      shade.addColorStop(1, '#3f1aa8');
      context.fillStyle = shade;
      context.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 260; i++) {
        context.fillStyle = `rgba(36,10,110,${0.16 + random() * 0.3})`;
        context.beginPath();
        context.arc(random() * 1024, random() * 330, 0.8 + random() * 2.6, 0, Math.PI * 2);
        context.fill();
      }
    });
    const head = new THREE.Mesh(geometry, skinMaterial(this.skin, { map, roughness: 0.26 }));
    this.octopus.add(head);
    this.buildEyes();
    return head;
  }

  private buildEyes(): void {
    const almond = new THREE.Shape();
    almond.moveTo(-0.27, 0.12);
    almond.quadraticCurveTo(-0.02, 0.14, 0.27, -0.1);
    almond.quadraticCurveTo(0.08, -0.25, -0.12, -0.17);
    almond.quadraticCurveTo(-0.27, -0.08, -0.27, 0.12);
    const inside = new THREE.ShapeGeometry(almond, 20);
    const socket = inside.clone().scale(1.2, 1.28, 1);
    const glow = glowTexture();
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      const dark = new THREE.Mesh(socket, new THREE.MeshBasicMaterial({ color: '#0d0533', side: THREE.DoubleSide }));
      const lit = new THREE.Mesh(inside, new THREE.MeshBasicMaterial({ color: '#dff6ff', toneMapped: false, side: THREE.DoubleSide }));
      lit.position.z = 0.018;
      lit.name = 'lit';
      const halo = new THREE.Mesh(inside.clone().scale(1.09, 1.12, 1), new THREE.MeshBasicMaterial({ color: '#27a9ff', toneMapped: false, side: THREE.DoubleSide }));
      halo.position.z = 0.009;
      halo.name = 'halo';
      eye.add(dark, halo, lit);
      eye.position.set(side * 0.37, 0.72, 0.83);
      eye.rotation.set(0.08, side * 0.42, 0);
      eye.scale.x = -side;
      eye.rotation.z = side * 0.14;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#38a8ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
      sprite.position.set(side * 0.38, 0.69, 1.02);
      this.octopus.add(eye, sprite);
      this.eyes.push(eye);
      this.eyeGlows.push(sprite);
    }
  }

  private buildArms(): void {
    const map = canvasTexture(16, 1024, (context) => {
      const shade = context.createLinearGradient(0, 1024, 0, 0);
      shade.addColorStop(0, '#5426c9');
      shade.addColorStop(0.6, '#6d3bec');
      shade.addColorStop(1, '#a06cff');
      context.fillStyle = shade;
      context.fillRect(0, 0, 16, 1024);
      for (let y = 0; y < 1024; y += 34) {
        context.fillStyle = 'rgba(24,4,92,0.5)';
        context.fillRect(0, y, 16, 4);
        context.fillStyle = 'rgba(190,160,255,0.2)';
        context.fillRect(0, y + 5, 16, 5);
      }
    });
    const material = skinMaterial(this.skin, { map, roughness: 0.34 });
    const uv = new Float32Array((RINGS + 1) * (SIDES + 1) * 2);
    const index: number[] = [];
    for (let ring = 0; ring <= RINGS; ring++) {
      for (let side = 0; side <= SIDES; side++) {
        const at = ring * (SIDES + 1) + side;
        uv[at * 2] = side / SIDES;
        uv[at * 2 + 1] = ring / RINGS;
        if (ring < RINGS && side < SIDES) {
          const next = at + SIDES + 1;
          index.push(at, next, at + 1, next, next + 1, at + 1);
        }
      }
    }
    for (let i = 0; i < ARMS; i++) {
      const geometry = new THREE.BufferGeometry();
      const positions = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (SIDES + 1) * 3), 3);
      const normals = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (SIDES + 1) * 3), 3);
      geometry.setAttribute('position', positions);
      geometry.setAttribute('normal', normals);
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      this.octopus.add(mesh);
      this.arms.push({ mesh, positions, normals, angle: ((i + 0.5) / ARMS) * Math.PI * 2, tip: new THREE.Vector3(), length: 3.1 + (i % 3) * 0.16 });
    }
  }

  private buildSuckers(): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      skinMaterial(this.skin, { color: '#a27cf2', roughness: 0.45 }),
      ARMS * 15,
    );
    mesh.frustumCulled = false;
    this.octopus.add(mesh);
    return mesh;
  }

  private buildFloor(): void {
    const rings = canvasTexture(1024, 1024, (context) => {
      context.translate(512, 512);
      context.strokeStyle = '#fff';
      for (const [radius, width, dash] of [[490, 5, 0], [462, 2, 0], [400, 12, 26], [340, 2, 0], [250, 5, 60], [190, 2, 0], [120, 2, 8]] as const) {
        context.lineWidth = width;
        context.setLineDash(dash ? [dash, dash * 0.6] : []);
        context.beginPath();
        context.arc(0, 0, radius, 0, Math.PI * 2);
        context.stroke();
      }
    });
    const spokes = canvasTexture(1024, 1024, (context) => {
      context.translate(512, 512);
      const fade = context.createRadialGradient(0, 0, 60, 0, 0, 500);
      fade.addColorStop(0, 'rgba(255,255,255,0.75)');
      fade.addColorStop(1, 'rgba(255,255,255,0.05)');
      context.strokeStyle = fade;
      context.lineWidth = 2;
      for (let i = 0; i < 48; i++) {
        context.rotate(Math.PI / 24);
        context.beginPath();
        context.moveTo(130, 0);
        context.lineTo(i % 4 ? 330 : 490, 0);
        context.stroke();
      }
    });
    for (const map of [rings, spokes]) {
      const material = new THREE.MeshBasicMaterial({ map, color: '#8f7bff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const part = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), material);
      this.floor.add(part);
    }
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);
  }

  private buildReels(): void {
    const random = seeded(23);
    const geometry = new THREE.ShapeGeometry(roundedRect(1, 1.72, 0.12), 8);
    const spots = geometry.attributes.position;
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < spots.count; i++) uv.setXY(i, spots.getX(i) + 0.5, spots.getY(i) / 1.72 + 0.5);
    const perKind = Math.ceil(REELS / REEL_KINDS);
    for (let kind = 0; kind < REEL_KINDS; kind++) {
      const map = canvasTexture(300, 516, (context) => drawReel(context, 300, 516, kind));
      const material = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.InstancedMesh(geometry, material, perKind);
      mesh.frustumCulled = false;
      this.reelMeshes.push(mesh);
      this.scene.add(mesh);
      for (let index = 0; index < perKind; index++) {
        this.reels.push({
          angle: random() * Math.PI * 2,
          radius: 2.2 + random() * 4.2,
          offset: random() * 16,
          pace: 0.7 + random() * 0.7,
          tilt: (random() - 0.5) * 0.5,
          mesh,
          index,
        });
      }
    }
  }

  private buildPanels(): void {
    const frame = new THREE.ExtrudeGeometry(roundedRect(0.92, 0.92, 0.2), { depth: 0.09, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 });
    PANEL_ICONS.forEach((icon) => {
      const panel = new THREE.Group();
      const body = new THREE.Mesh(frame, new THREE.MeshStandardMaterial({ color: '#2a1c86', roughness: 0.22, metalness: 0.35, emissive: '#3b22c9', emissiveIntensity: 0.35 }));
      const map = canvasTexture(256, 256, (context) => drawIcon(context, icon, 128, 128, 150));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
      face.position.z = 0.125;
      panel.add(body, face);
      this.panels.push(panel);
      this.scene.add(panel);
    });
  }

  private buildPadlock(): void {
    const steel = new THREE.MeshStandardMaterial({ color: '#efeaff', roughness: 0.16, metalness: 0.85 });
    const violet = new THREE.MeshStandardMaterial({ color: '#6b3df0', roughness: 0.22, metalness: 0.45, emissive: '#4520d8', emissiveIntensity: 0.55 });
    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(roundedRect(1.05, 0.86, 0.18), { depth: 0.28, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 }),
      violet,
    );
    body.position.z = -0.14;
    const hole = new THREE.Group();
    const lit = new THREE.MeshBasicMaterial({ color: '#dff6ff', toneMapped: false });
    const circle = new THREE.Mesh(new THREE.CircleGeometry(0.12, 28), lit);
    circle.position.y = 0.07;
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.26), lit);
    slot.position.y = -0.08;
    hole.add(circle, slot);
    hole.position.z = 0.205;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.085, 14, 36, Math.PI), steel);
    arch.position.y = 0.32;
    const legs = [-0.33, 0.33].map((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.4, 14), steel);
      leg.position.set(x, 0.12, 0);
      return leg;
    });
    this.shackle.add(arch, ...legs);
    this.padlock.add(body, hole, this.shackle);
    this.scene.add(this.padlock);
  }

  private buildDust(): THREE.Points {
    const random = seeded(41);
    const headSpots = this.head.geometry.attributes.position;
    const sizes = new Float32Array(DUST);
    const colors = new Float32Array(DUST * 3);
    const palette = ['#8f6bff', '#4d8dff', '#d65cff', '#e8e2ff'].map((color) => new THREE.Color(color));
    for (let i = 0; i < DUST; i++) {
      const isHead = i % 5 < 2;
      const at = Math.floor(random() * headSpots.count);
      this.dustSpots.push({
        arm: i % ARMS,
        ring: Math.floor(random() * (RINGS + 1)),
        side: Math.floor(random() * SIDES),
        head: isHead ? new THREE.Vector3().fromBufferAttribute(headSpots as THREE.BufferAttribute, at) : null,
      });
      const angle = random() * Math.PI * 2;
      const radius = 2 + random() * 6;
      this.dustHome.set([Math.cos(angle) * radius, (random() - 0.5) * 7, Math.sin(angle) * radius - 1], i * 3);
      sizes[i] = 0.6 + random() * 1.4;
      palette[Math.floor(random() * palette.length)].toArray(colors, i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.045, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const dust = new THREE.Points(geometry, material);
    dust.frustumCulled = false;
    this.scene.add(dust);
    return dust;
  }

  /** Arms rest on the floor and curl at the end. The side ones can rise and hold something. */
  private moveArms(time: number): void {
    const { reach } = this.look;
    const spot = new THREE.Vector3();
    const along = new THREE.Vector3();
    const side = new THREE.Vector3();
    const out = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    let sucker = 0;

    this.arms.forEach((arm, number) => {
      const lift = reach * this.liftOf(number);
      const beat = time * 1.15 + number * 1.9;
      const piece = (arm.length * (1 - lift * 0.12)) / RINGS;
      spot.set(Math.cos(arm.angle) * 0.36, 0.22, Math.sin(arm.angle) * 0.36);
      for (let ring = 0; ring <= RINGS; ring++) {
        const s = ring / RINGS;
        const rest = -1.2 + smooth(0.1, 0.4, s) * 1.32 + smooth(0.48, 1, s) ** 1.7 * 5.4 + Math.sin(beat + s * 4.5) * 0.26 * s;
        const raised = -0.55 + smooth(0, 0.5, s) * 1.75 + smooth(0.72, 1, s) * 2.4 + Math.sin(beat + s * 3) * 0.1 * s;
        const pitch = mix(rest, raised, lift);
        const yaw = arm.angle + Math.sin(beat * 0.8 + s * 3.4) * 0.3 * s * (1 - lift * 0.6);
        along.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw));
        side.set(-Math.sin(yaw), 0, Math.cos(yaw));
        out.crossVectors(side, along).normalize();
        if (ring > 0) spot.addScaledVector(along, piece);
        const thick = 0.235 * (1 - s) ** 0.85 + 0.028;
        for (let edge = 0; edge <= SIDES; edge++) {
          const turn = (edge / SIDES) * Math.PI * 2;
          normal.copy(side).multiplyScalar(Math.cos(turn)).addScaledVector(out, Math.sin(turn));
          const at = ring * (SIDES + 1) + edge;
          arm.positions.setXYZ(at, spot.x + normal.x * thick, spot.y + normal.y * thick, spot.z + normal.z * thick);
          arm.normals.setXYZ(at, normal.x, normal.y, normal.z);
        }
        if (ring === Math.round(RINGS * 0.86)) arm.tip.copy(spot);
        if (ring > RINGS * 0.3 && ring % 3 === 0 && sucker < (number + 1) * 15) {
          // Suckers sit on the inner side of the curl.
          const size = thick * 0.24;
          matrix.makeScale(size, size, size).setPosition(spot.x + out.x * thick * 0.93, spot.y + out.y * thick * 0.93, spot.z + out.z * thick * 0.93);
          this.suckers.setMatrixAt(sucker++, matrix);
        }
      }
      while (sucker < (number + 1) * 15) this.suckers.setMatrixAt(sucker++, matrix.makeScale(0, 0, 0));
      arm.positions.needsUpdate = true;
      arm.normals.needsUpdate = true;
    });
    this.suckers.instanceMatrix.needsUpdate = true;
  }

  /** Arms on the left and right rise; the front and back ones keep the octopus standing. */
  private liftOf(arm: number): number {
    return Math.abs(Math.cos(this.arms[arm].angle)) > 0.7 ? 1 : 0.12;
  }

  private moveEyes(time: number): void {
    const { eyes, body } = this.look;
    const blink = !this.calm && time % 5.3 < 0.14 ? 0.12 : 1;
    this.eyes.forEach((eye, index) => {
      const open = Math.max(0.03, Math.min(1, eyes * 1.2) * blink * 0.82);
      eye.scale.y = open;
      (eye.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.set('#27a9ff').multiplyScalar(0.2 + eyes * 0.8);
      (eye.children[2] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.set('#dff6ff').multiplyScalar(0.25 + eyes * 0.75);
      const glow = this.eyeGlows[index];
      glow.scale.setScalar(1.0 + Math.sin(time * 2.4) * 0.06);
      glow.material.opacity = eyes * blink * body * (this.isLight ? 0.35 : 0.6);
    });
  }

  private moveReels(time: number, delta: number): void {
    const { storm, stormSpeed } = this.look;
    this.stormDistance += delta * stormSpeed * 2.2;
    const isOn = storm > 0.01;
    this.reelMeshes.forEach((mesh) => {
      mesh.visible = isOn;
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, storm);
    });
    if (!isOn) return;
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const place = new THREE.Vector3();
    const size = new THREE.Vector3();
    for (const reel of this.reels) {
      const y = ((((reel.offset + this.stormDistance * reel.pace) % 16) + 16) % 16) - 8;
      // Videos stay beside and behind the middle, so words on top of them remain readable.
      place.set(Math.cos(reel.angle) * reel.radius, y, Math.sin(reel.angle) * reel.radius * 0.5 - 2.2);
      euler.set(0, -place.x * 0.11, reel.tilt * 0.5 + Math.sin(time * 0.6 + reel.offset) * 0.05);
      const stretch = 1 + Math.min(1.1, stormSpeed * 0.12);
      size.set(1, stretch, 1);
      matrix.compose(place, turn.setFromEuler(euler), size);
      reel.mesh.setMatrixAt(reel.index, matrix);
    }
    this.reelMeshes.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
  }

  private movePanels(time: number): void {
    const { panels, scale } = this.look;
    this.panels.forEach((panel, index) => {
      panel.visible = panels > 0.01;
      if (!panel.visible) return;
      const isPicked = index === this.picked;
      const isLeft = index % 2 === 0;
      const row = Math.floor(index / 2);
      const x = (isLeft ? -1 : 1) * [1.6, 2.12, 2.05][row] * (this.camera.aspect < 1 ? 0.8 : 1);
      const y = [1.72, 0.72, -0.3][row] + Math.sin(time * 1.3 + index) * 0.06;
      const grown = panels * scale * (isPicked ? 1.22 : 0.82);
      const now = panel.scale.x || 0.001;
      panel.scale.setScalar(this.calm ? grown : mix(now, grown, 0.14));
      panel.position.set(this.look.x + x * scale, this.look.y + y * scale, 0.75 + (isPicked ? 0.35 : 0));
      panel.rotation.set(Math.sin(time + index) * 0.05, (isLeft ? 0.35 : -0.35) * (isPicked ? 0.3 : 1), 0);
      const body = (panel.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
      body.emissiveIntensity = isPicked ? 0.35 : 0.3;
      body.color.set(isPicked ? '#5a22e6' : '#2a1c86');
    });
  }

  private movePadlock(): void {
    const { padlock, shut, x, y, scale } = this.look;
    this.padlock.visible = padlock > 0.01;
    this.padlock.position.set(x, y - 0.35 * scale + (1 - padlock) * 2.6, 1.75);
    this.padlock.scale.setScalar(padlock * scale * 0.86);
    this.padlock.rotation.y = (1 - padlock) * 5;
    this.shackle.position.y = 0.18 + (1 - shut) * 0.3;
    this.shackle.rotation.y = (1 - shut) * 0.5;
  }

  private moveDust(time: number): void {
    const { dust, gather } = this.look;
    this.dust.visible = dust > 0.01;
    if (!this.dust.visible) return;
    (this.dust.material as THREE.PointsMaterial).opacity = Math.min(1, dust);
    const spots = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    const goal = new THREE.Vector3();
    this.octopus.updateMatrixWorld();
    for (let i = 0; i < DUST; i++) {
      const { arm, ring, side, head } = this.dustSpots[i];
      if (head) goal.copy(head);
      else goal.fromBufferAttribute(this.arms[arm].positions, ring * (SIDES + 1) + side);
      goal.applyMatrix4(this.octopus.matrixWorld);
      const late = (i % 97) / 97;
      const near = smooth(late * 0.35, 0.65 + late * 0.35, gather);
      const swirl = (1 - near) * near * 5;
      const drift = Math.sin(time * 0.5 + i) * 0.12 * (1 - near);
      const x = mix(this.dustHome[i * 3], goal.x, near);
      const z = mix(this.dustHome[i * 3 + 2], goal.z, near);
      spots.setXYZ(
        i,
        x * Math.cos(swirl) - z * Math.sin(swirl) + drift,
        mix(this.dustHome[i * 3 + 1], goal.y, near) + drift,
        x * Math.sin(swirl) + z * Math.cos(swirl),
      );
    }
    spots.needsUpdate = true;
  }
}
