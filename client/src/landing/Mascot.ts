import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type Point = [number, number, number];
type Arm = {
  /** Resting curve, from the body to the tip. */
  curve: THREE.CatmullRomCurve3;
  rest: THREE.Vector3[];
  spots: THREE.Vector3[];
  geometry: THREE.BufferGeometry;
  /** How far the arm is reaching for the pointer, 0 to 1. */
  reach: number;
  beat: number;
  thick: number;
};

const RINGS = 64;
const SIDES = 18;
const SUCKERS = 20;
const EYE = 0.34;
/** Where the padlock hangs along its arm. */
const HOLD = 0.87;
const LOCK_ARM = 5;

/**
 * Four arms on the right; the left side mirrors them. Each one leaves the body at `from` degrees,
 * turns by `bend` along its length and rolls up by `curl` at the tip.
 */
const ARM_SHAPES: { root: Point; depth: number; length: number; from: number; bend: number; curl: number; thick: number }[] = [
  { root: [0.12, 0.3, -0.2], depth: -0.1, length: 3.6, from: -28, bend: 135, curl: 250, thick: 0.34 },
  { root: [0.12, 0.26, 0], depth: 0.2, length: 3.95, from: -42, bend: 82, curl: 290, thick: 0.38 },
  { root: [0.14, 0.24, 0.12], depth: 0.75, length: 3.85, from: -62, bend: 78, curl: 300, thick: 0.4 },
  { root: [0.12, 0.2, 0.2], depth: 1.05, length: 3, from: -80, bend: 70, curl: 300, thick: 0.36 },
];

/** Points along an arm at rest. */
function armPoints({ root, depth, length, from, bend, curl }: (typeof ARM_SHAPES)[number], mirror: number): THREE.Vector3[] {
  const steps = 160;
  const points: THREE.Vector3[] = [];
  let [x, y] = root;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    if (i % 10 === 0) points.push(new THREE.Vector3(x * mirror, y, root[2] + (depth - root[2]) * smooth(0, 0.7, s)));
    const angle = ((from + bend * s + curl * s ** 5) * Math.PI) / 180;
    x += (Math.cos(angle) * length) / steps;
    y += (Math.sin(angle) * length) / steps;
  }
  return points;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function paint(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * The LockedIn octopus for the main page: dark glossy skin with circuit lines, eyes that follow the
 * pointer and arms that reach for it. One arm carries the padlock, away from the face.
 */
export class Mascot {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms: Arm[] = [];
  private readonly eyes: { ball: THREE.Mesh; lid: THREE.Object3D; low: THREE.Object3D; glints: THREE.Object3D[]; side: number }[] = [];
  private readonly lock = new THREE.Group();
  private readonly shackle = new THREE.Group();
  private readonly skin: THREE.MeshPhysicalMaterial;
  private readonly cups: THREE.InstancedMesh;
  private readonly circuits: THREE.MeshPhysicalMaterial;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private pointer = new THREE.Vector2();
  private gaze = new THREE.Vector2();
  private isNear = false;
  private isLocked = false;
  private shut = 0;
  private poked = -9;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly calm: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const environment = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = environment.fromScene(new RoomEnvironment(), 0.03).texture;
    environment.dispose();
    const light = (color: string, power: number, ...at: Point) => {
      const lamp = new THREE.DirectionalLight(color, power);
      lamp.position.set(...at);
      this.scene.add(lamp);
    };
    light('#e6dcff', 1.7, 1.5, 5, 6);
    // Coloured light from behind draws the outline.
    light('#3f8cff', 6, -5, 2.5, -3.5);
    light('#a14bff', 6, 5, 2.5, -3.5);
    light('#6a4bff', 2.5, 0, -4, 3);

    this.skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.28, bumpMap: this.pores(), bumpScale: 1.6 });
    this.circuits = this.skin.clone();
    this.buildHead();
    this.buildEyes();
    this.cups = this.buildArms();
    this.buildLock();
    this.body.add(this.head);
    this.scene.add(this.body);
    this.setLight(false);
    this.resize();
  }

  start(): void {
    this.stop();
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      const delta = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.draw(delta);
    };
    this.last = performance.now();
    this.frame = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
  }

  readonly resize = (): void => {
    const width = this.canvas.clientWidth || this.canvas.width;
    const height = this.canvas.clientHeight || this.canvas.height;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.position.set(0, 0.35, 8.6 * Math.max(1, 1.42 / this.camera.aspect));
    this.camera.lookAt(0, 0.42, 0);
    this.camera.updateProjectionMatrix();
  };

  setLight(isLight: boolean): void {
    this.scene.environmentIntensity = isLight ? 0.55 : 0.36;
    this.renderer.toneMappingExposure = isLight ? 1.25 : 1.1;
  }

  /** Follows the pointer, given in window pixels. */
  watch(x: number, y: number): void {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    this.pointer.set(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
    this.isNear = Math.abs(this.pointer.x) < 1.1 && Math.abs(this.pointer.y) < 1.1;
  }

  /** It blinks and shakes its arms when tapped. */
  poke(): void {
    this.poked = this.clock;
  }

  setLocked(isLocked: boolean): void {
    this.isLocked = isLocked;
  }

  dispose(): void {
    this.stop();
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material as THREE.MeshPhysicalMaterial | undefined;
      material?.map?.dispose();
      material?.emissiveMap?.dispose();
      material?.bumpMap?.dispose();
      material?.dispose();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  draw(delta: number): void {
    this.clock += delta;
    const time = this.calm ? 1 : this.clock;
    const follow = this.calm ? 1 : 1 - Math.exp(-delta * 6);
    const aim = this.pointer.clone().clampScalar(-1.6, 1.6);
    this.gaze.lerp(aim, follow);
    this.shut += ((this.isLocked ? 1 : 0) - this.shut) * (this.calm ? 1 : 1 - Math.exp(-delta * 16));

    this.body.position.y = Math.sin(time * 1.1) * 0.05;
    this.body.rotation.y = this.gaze.x * 0.1;
    this.head.rotation.set(-this.gaze.y * 0.14, this.gaze.x * 0.34, -this.gaze.x * 0.05);
    this.head.scale.set(1 - Math.sin(time * 1.7) * 0.008, 1 + Math.sin(time * 1.7) * 0.016, 1);
    this.moveEyes(time);
    this.moveArms(time, delta);
    this.renderer.render(this.scene, this.camera);
  }

  private pores(): THREE.CanvasTexture {
    const texture = paint(512, 512, (context) => {
      context.fillStyle = '#808080';
      context.fillRect(0, 0, 512, 512);
      let seed = 5;
      const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 2600; i++) {
        const tone = random() > 0.5 ? 255 : 0;
        context.fillStyle = `rgba(${tone},${tone},${tone},${random() * 0.3})`;
        context.beginPath();
        context.arc(random() * 512, random() * 512, 1 + random() * 3.4, 0, Math.PI * 2);
        context.fill();
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  }

  private buildHead(): void {
    // Big round crown, narrow face, and a skirt that flows into the arms.
    const profile = new THREE.CatmullRomCurve3(
      ([[0, -0.42], [0.34, -0.38], [0.6, -0.2], [0.7, 0.12], [0.76, 0.54], [0.93, 0.98], [1.1, 1.42], [1.06, 1.9], [0.76, 2.3], [0.36, 2.47], [0, 2.5]] as const).map(([x, y]) => new THREE.Vector3(x, y, 0)),
    )
      .getPoints(90)
      .map(({ x, y }) => new THREE.Vector2(Math.max(0, x), y));
    const geometry = new THREE.LatheGeometry(profile, 96);
    geometry.rotateY(Math.PI);
    const spots = geometry.attributes.position;
    const colors = new Float32Array(spots.count * 3);
    const low = new THREE.Color('#200a56');
    const high = new THREE.Color('#4c1fb0');
    const color = new THREE.Color();
    for (let i = 0; i < spots.count; i++) {
      const x = spots.getX(i);
      const y = spots.getY(i);
      const z = spots.getZ(i);
      // Two hollows for the eyes, with a brow above them.
      const front = smooth(0.1, 0.6, z);
      const hollow = Math.exp(-((Math.abs(x) - 0.43) ** 2) / 0.05 - (y - 0.68) ** 2 / 0.05);
      const brow = Math.exp(-((Math.abs(x) - 0.38) ** 2) / 0.09 - (y - 1.02) ** 2 / 0.018);
      spots.setXYZ(i, x, y, z * 0.95 + front * (brow * 0.13 - hollow * 0.1) - smooth(0.9, 2.5, y) * 0.16);
      color.lerpColors(low, high, smooth(-0.3, 2.2, y)).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    this.circuits.emissive.set('#5aa8ff');
    this.circuits.emissiveIntensity = 1.5;
    this.circuits.emissiveMap = paint(2048, 1024, (context) => {
      context.fillStyle = '#000';
      context.fillRect(0, 0, 2048, 1024);
      context.lineWidth = 5;
      context.lineJoin = 'round';
      const lines: [number, number][][] = [
        [[0, 60], [0, 235]],
        [[46, 70], [46, 190], [84, 240], [84, 330]],
        [[100, 120], [100, 190], [170, 270], [170, 360]],
        [[170, 90], [170, 170], [262, 262], [262, 420]],
        [[262, 130], [262, 180], [350, 268], [350, 380]],
        [[420, 200], [420, 330], [470, 400]],
      ];
      for (const side of [-1, 1]) {
        for (const line of lines) {
          const [endX, endY] = line[line.length - 1];
          const shade = context.createLinearGradient(0, line[0][1], 0, endY);
          shade.addColorStop(0, 'rgba(140,90,255,0)');
          shade.addColorStop(1, 'rgba(200,225,255,0.95)');
          context.strokeStyle = context.fillStyle = shade;
          context.beginPath();
          line.forEach(([x, y]) => context.lineTo(1024 + side * x, y));
          context.stroke();
          context.beginPath();
          context.ellipse(1024 + side * endX, endY, 9, 5, 0, 0, Math.PI * 2);
          context.fill();
        }
      }
    });
    this.head.add(new THREE.Mesh(geometry, this.circuits));
  }

  private buildEyes(): void {
    const iris = paint(2048, 1024, (context) => {
      // The front of the ball is a quarter of the way across.
      context.fillStyle = '#0b1466';
      context.fillRect(0, 0, 2048, 1024);
      context.translate(512, 512);
      const ring = context.createRadialGradient(0, 0, 40, 0, 0, 290);
      ring.addColorStop(0, '#e8fbff');
      ring.addColorStop(0.34, '#6fd6ff');
      ring.addColorStop(0.7, '#2b7dff');
      ring.addColorStop(0.93, '#3a24d6');
      ring.addColorStop(1, '#0b1466');
      context.fillStyle = ring;
      context.beginPath();
      context.arc(0, 0, 290, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(225,245,255,0.35)';
      context.lineWidth = 4;
      for (let i = 0; i < 48; i++) {
        const turn = (i / 48) * Math.PI * 2;
        context.beginPath();
        context.moveTo(Math.cos(turn) * 112, Math.sin(turn) * 112);
        context.lineTo(Math.cos(turn) * (165 + (i % 3) * 18), Math.sin(turn) * (165 + (i % 3) * 18));
        context.stroke();
      }
      context.fillStyle = '#050318';
      context.beginPath();
      context.arc(0, 0, 100, 0, Math.PI * 2);
      context.fill();
    });
    const ballShape = new THREE.SphereGeometry(EYE, 48, 32);
    const ballSkin = new THREE.MeshPhysicalMaterial({ map: iris, emissiveMap: iris, emissive: '#ffffff', emissiveIntensity: 0.85, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
    const lidShape = new THREE.SphereGeometry(EYE * 1.09, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    const lidColor = new THREE.Color('#331583');
    lidShape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lidShape.attributes.position.count * 3).map((_, i) => lidColor.toArray()[i % 3]), 3));
    const lidSkin = this.skin.clone();
    lidSkin.side = THREE.DoubleSide;
    const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.4, 0.68, 0.43);
      eye.rotation.y = side * 0.3;
      const ball = new THREE.Mesh(ballShape, ballSkin);
      const lid = new THREE.Mesh(lidShape, lidSkin);
      const low = new THREE.Mesh(lidShape, lidSkin);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10), shine);
      glint.position.set(0.085 - side * 0.02, 0.09, EYE * 0.96);
      const small = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), shine);
      small.position.set(-0.08 - side * 0.02, -0.08, EYE * 0.96);
      eye.add(ball, lid, low, glint, small);
      this.head.add(eye);
      this.eyes.push({ ball, lid, low, glints: [glint, small], side });
    }
  }

  private buildArms(): THREE.InstancedMesh {
    const uv = new Float32Array((RINGS + 1) * (SIDES + 1) * 2);
    const colors = new Float32Array((RINGS + 1) * (SIDES + 1) * 3);
    const index: number[] = [];
    const color = new THREE.Color();
    const [root, middle, tip, belly] = ['#240c62', '#441a9e', '#7a3df5', '#7d4df0'].map((name) => new THREE.Color(name));
    for (let ring = 0; ring <= RINGS; ring++) {
      const s = ring / RINGS;
      for (let side = 0; side <= SIDES; side++) {
        const at = ring * (SIDES + 1) + side;
        uv.set([side / SIDES, s * 5], at * 2);
        color.lerpColors(root, middle, smooth(0, 0.5, s)).lerp(tip, smooth(0.55, 1, s) * 0.8);
        // The inner side, where the suckers sit, is lighter.
        color.lerp(belly, smooth(0.35, 0.95, -Math.sin((side / SIDES) * Math.PI * 2)) * 0.5).toArray(colors, at * 3);
        if (ring < RINGS && side < SIDES) {
          const next = at + SIDES + 1;
          index.push(at, at + 1, next, next, at + 1, next + 1);
        }
      }
    }
    for (const mirror of [1, -1]) {
      ARM_SHAPES.forEach((shape, number) => {
        const rest = armPoints(shape, mirror);
        const geometry = new THREE.BufferGeometry();
        for (const name of ['position', 'normal']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (SIDES + 1) * 3), 3));
        geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setIndex(index);
        const mesh = new THREE.Mesh(geometry, this.skin);
        mesh.frustumCulled = false;
        this.body.add(mesh);
        this.arms.push({
          curve: new THREE.CatmullRomCurve3(rest.map((point) => point.clone())),
          rest,
          spots: Array.from({ length: RINGS + 1 }, () => new THREE.Vector3()),
          geometry,
          reach: 0,
          beat: number * 1.7 + (mirror > 0 ? 0 : 0.9),
          thick: shape.thick,
        });
      });
    }
    const cup = new THREE.TorusGeometry(0.72, 0.3, 8, 18);
    const cups = new THREE.InstancedMesh(cup, new THREE.MeshPhysicalMaterial({ color: '#b68cff', roughness: 0.3, clearcoat: 0.8, emissive: '#8b3dff', emissiveIntensity: 0.55 }), this.arms.length * SUCKERS * 2);
    cups.frustumCulled = false;
    this.body.add(cups);
    return cups;
  }

  private buildLock(): void {
    const shape = new THREE.Shape();
    const [w, h, r] = [0.44, 0.36, 0.13];
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r);
    shape.quadraticCurveTo(-w, -h, -w + r, -h);
    const steel = new THREE.MeshPhysicalMaterial({ color: '#dcd6ff', roughness: 0.14, metalness: 0.95 });
    const box = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 5 }),
      new THREE.MeshPhysicalMaterial({ color: '#7d4dff', roughness: 0.2, metalness: 0.25, clearcoat: 1, emissive: '#4b1fe0', emissiveIntensity: 0.5 }),
    );
    box.position.set(0, -0.62, -0.1);
    const lit = new THREE.MeshBasicMaterial({ color: '#d8f4ff', toneMapped: false });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.095, 28), lit);
    hole.position.set(0, -0.56, 0.155);
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.2), lit);
    slot.position.set(0, -0.68, 0.155);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.07, 14, 36, Math.PI), steel);
    const legs = [-0.27, 0.27].map((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 16), steel);
      leg.position.set(x, -0.17, 0);
      return leg;
    });
    // It swings open around its left leg.
    for (const part of [arch, ...legs]) part.position.x += 0.27;
    this.shackle.add(arch, ...legs);
    this.lock.scale.setScalar(0.72);
    this.lock.add(box, hole, slot, this.shackle);
    this.body.add(this.lock);
  }

  private moveEyes(time: number): void {
    const sincePoke = this.clock - this.poked;
    const blink = this.calm ? 0 : Math.max(1 - Math.abs((time % 4.7) - 0.09) / 0.09, 1 - Math.abs(sincePoke - 0.12) / 0.12, 0);
    // The brow lowers a little when the lock shuts.
    const stare = 0.12 * this.shut;
    for (const { ball, lid, low, glints, side } of this.eyes) {
      ball.rotation.set(-this.gaze.y * 0.26, this.gaze.x * 0.3 - side * 0.24, 0);
      for (const glint of glints) glint.visible = blink < 0.4;
      const close = Math.min(1, blink + stare);
      lid.rotation.set(-0.44 + close * 1.32, 0, side * 0.42 * (1 - blink));
      low.rotation.set(Math.PI + 0.56 - blink * 0.44, 0, side * 0.3 * (1 - blink));
    }
  }

  private moveArms(time: number, delta: number): void {
    // The pointer, on a plane in front of the octopus.
    const target = new THREE.Vector3(this.pointer.x, this.pointer.y, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    target.multiplyScalar((0.9 - this.camera.position.z) / target.z).add(this.camera.position);
    target.y -= this.body.position.y;
    const shake = Math.max(0, 1 - (this.clock - this.poked) * 1.4);

    const along = new THREE.Vector3();
    const side = new THREE.Vector3();
    const inner = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const pull = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const size = new THREE.Vector3();
    const facing = new THREE.Quaternion();
    const place = new THREE.Vector3();
    const ahead = new THREE.Vector3(0, 0, 1);
    let cup = 0;

    this.arms.forEach((arm, number) => {
      arm.curve.points.forEach((point, k) => {
        const loose = (k / (arm.rest.length - 1)) ** 1.4 * (0.13 + shake * 0.16);
        const beat = time * 1.05 + arm.beat - (k / (arm.rest.length - 1)) * 4.5 + shake * Math.sin(this.clock * 26);
        point.copy(arm.rest[k]).add(pull.set(Math.sin(beat) * loose, Math.cos(beat * 0.9) * loose, Math.sin(beat * 0.7) * loose * 0.6));
      });
      const { spots } = arm;
      for (let ring = 0; ring <= RINGS; ring++) arm.curve.getPoint(ring / RINGS, spots[ring]);

      // Arms near the pointer stretch out for it. The one with the padlock keeps still.
      const isOnSide = Math.sign(target.x) === Math.sign(arm.rest[3].x);
      const away = pull.copy(target).sub(spots[RINGS]).length();
      const wants = this.isNear && isOnSide && number !== LOCK_ARM ? smooth(2.1, 0.5, away) * 0.85 : 0;
      arm.reach += (wants - arm.reach) * (this.calm ? 1 : 1 - Math.exp(-delta * 3.5));
      if (arm.reach > 0.002) {
        pull.copy(target).sub(spots[RINGS]).multiplyScalar(arm.reach);
        for (let ring = 1; ring <= RINGS; ring++) spots[ring].addScaledVector(pull, smooth(0.15, 1, ring / RINGS));
      }

      const { position, normal: normals } = arm.geometry.attributes;
      for (let ring = 0; ring <= RINGS; ring++) {
        const s = ring / RINGS;
        along.copy(spots[Math.min(RINGS, ring + 1)]).sub(spots[Math.max(0, ring - 1)]).normalize();
        // The inner side turns with the curl, so the suckers show.
        side.set(0, 0, 1).addScaledVector(along, -along.z).normalize();
        inner.crossVectors(along, side).multiplyScalar(arm.rest[3].x > 0 ? 1 : -1);
        side.crossVectors(inner, along);
        const thick = arm.thick * (1 - s) ** 0.8 * (0.72 + 0.28 * smooth(0, 0.16, s)) + 0.026;
        for (let edge = 0; edge <= SIDES; edge++) {
          const turn = (edge / SIDES) * Math.PI * 2;
          normal.copy(side).multiplyScalar(Math.cos(turn)).addScaledVector(inner, Math.sin(turn));
          const at = ring * (SIDES + 1) + edge;
          position.setXYZ(at, spots[ring].x + normal.x * thick, spots[ring].y + normal.y * thick, spots[ring].z + normal.z * thick);
          normals.setXYZ(at, normal.x, normal.y, normal.z);
        }
        const isCupRing = ring >= 15 && ring < 15 + SUCKERS * 2.3 && Math.floor((ring - 15) / 2.3) !== Math.floor((ring - 16) / 2.3);
        if (isCupRing) {
          for (const row of [-1, 1]) {
            normal.copy(inner).multiplyScalar(-0.86).addScaledVector(side, row * 0.5).normalize();
            place.copy(spots[ring]).addScaledVector(normal, thick * 0.97);
            facing.setFromUnitVectors(ahead, normal);
            size.setScalar(thick * 0.27);
            this.cups.setMatrixAt(cup++, matrix.compose(place, facing, size));
          }
        }
      }
      position.needsUpdate = true;
      normals.needsUpdate = true;
    });
    this.cups.count = cup;
    this.cups.instanceMatrix.needsUpdate = true;

    // The padlock hangs from its arm and swings a little.
    const hand = this.arms[LOCK_ARM].spots[Math.round(RINGS * HOLD)];
    this.lock.position.copy(hand).add(pull.set(0, -0.12, 0.2));
    this.lock.rotation.set(0, 0.22, Math.sin(time * 1.3) * 0.07);
    this.shackle.position.set(-0.27, (1 - this.shut) * 0.16, 0);
    this.shackle.rotation.y = (1 - this.shut) * -0.75;
  }
}
