import parts from './octopus-parts.json';

/** Pieces cut from the octopus on the LockedIn poster. Every arm is stored straightened, so it can be bent any way. */
type Part = { at: number[]; length: number; spine: number[]; width: number[] };
type Arm = {
  part: Part;
  isMirrored: boolean;
  /** Direction of the arm at each joint when it rests, without jumps at a full turn. */
  angles: number[];
  root: [number, number];
  phase: number;
  /** Which way this arm leans, compared with the others, when they all trail behind. */
  lean: number;
  points: boolean;
};

export type Pose = {
  /** Seconds. */
  time: number;
  /** Speed of the body, in its own widths per second. */
  velocity: [number, number];
  /** Where the pointing arm aims, from the middle of the body, in canvas pixels. Null when it isn't pointing. */
  target: [number, number] | null;
  /** How far the arm is stretched out, 0 to 1. */
  reach: number;
  /** Where the eyes look, each from -1 to 1. */
  gaze: [number, number];
  /** 1 is open, 0 is shut. */
  open: number;
  /** Turn of the whole body, in radians. */
  tilt: number;
};

/** The size of the drawing in poster units, with room for a stretched arm on every side. */
export const WORLD = { width: 2600, height: 2300 };
/** The octopus itself, at rest, inside that drawing. */
export const BODY_WIDTH = 1540;
const MIDDLE: [number, number] = [848, 690];
const ATLAS = 1024;
const JOINTS = 48;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The same direction as `angle`, written as the number closest to `near`. */
const closest = (angle: number, near: number) => angle + Math.round((near - angle) / (Math.PI * 2)) * Math.PI * 2;

const VERTEX = 'attribute vec2 p;attribute vec2 u;varying vec2 v;uniform vec2 s;void main(){v=u;gl_Position=vec4(p*s,0.,1.);}';
const FRAGMENT = 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}';

function makeArm(name: keyof typeof parts.arms, isMirrored: boolean, phase: number, lean: number): Arm {
  const part: Part = parts.arms[name];
  const x = (joint: number) => (isMirrored ? MIDDLE[0] * 2 - part.spine[joint * 2] : part.spine[joint * 2]);
  const angles: number[] = [];
  for (let joint = 0; joint < JOINTS; joint++) {
    const angle = Math.atan2(part.spine[joint * 2 + 3] - part.spine[joint * 2 + 1], x(joint + 1) - x(joint));
    angles.push(joint ? closest(angle, angles[joint - 1]) : angle);
  }
  return { part, isMirrored, angles, root: [x(0), part.spine[1]], phase, lean, points: name === 'mid' };
}

/** Two short arms behind the others, which close the gap in the middle. */
function makeBackArm(side: number): Arm {
  const arm = makeArm('low', side > 0, 2 + side, side * 0.1);
  const angles = arm.angles.map((_, joint) => Math.PI / 2 - side * (0.28 - 0.5 * (joint / JOINTS) + 3.6 * (joint / JOINTS) ** 5));
  return { ...arm, part: { ...arm.part, length: arm.part.length * 0.6 }, angles, root: [MIDDLE[0] + side * 52, 740] };
}

export class Puppet {
  private readonly gl: WebGLRenderingContext;
  private readonly arms: Arm[] = [
    makeBackArm(-1),
    makeBackArm(1),
    makeArm('low', false, 0.4, 0.3),
    makeArm('low', true, 1.3, -0.3),
    makeArm('up', false, 2.1, 0.5),
    makeArm('up', true, 3.2, -0.5),
    makeArm('mid', false, 0, 0.4),
    makeArm('mid', true, 1.9, -0.4),
  ];
  private readonly front: Arm[] = [makeArm('front', false, 1.1, 0.12), makeArm('front', true, 2.6, -0.12)];
  private vertices: number[] = [];
  private readonly size: WebGLUniformLocation | null;

  constructor(private readonly canvas: HTMLCanvasElement, image: HTMLImageElement) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error('WebGL is not available');
    this.gl = gl;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    this.size = gl.getUniformLocation(program, 's');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    ['p', 'u'].forEach((name, index) => {
      const place = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 16, index * 8);
    });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Sets the width of the canvas in CSS pixels. */
  resize(width: number): void {
    const density = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round((this.canvas.width * WORLD.height) / WORLD.width);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  draw(pose: Pose): void {
    const { gl } = this;
    this.vertices = [];
    const unit = WORLD.width / this.canvas.clientWidth;
    const aim: [number, number] | null = pose.target && [pose.target[0] * unit, pose.target[1] * unit];
    for (const arm of this.arms) this.addArm(arm, pose, aim);
    this.addHead(pose);
    for (const arm of this.front) this.addArm(arm, pose, null);

    gl.uniform2f(this.size, 2 / WORLD.width, -2 / WORLD.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.vertices), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, this.vertices.length / 4);
  }

  private addArm(arm: Arm, { time, velocity, reach, tilt }: Pose, aim: [number, number] | null): void {
    const { part, angles, isMirrored } = arm;
    const speed = Math.hypot(...velocity);
    const trail = Math.min(0.85, speed * 0.55);
    const behind = Math.atan2(-velocity[1], -velocity[0]) - tilt;
    // Only the arm on the side of the target points, and it draws in slightly as it straightens.
    const isPointing = arm.points && aim !== null && aim[0] > 0 === isMirrored;
    const stretch = isPointing ? reach : 0;
    const step = (part.length / JOINTS) * (1 - stretch * 0.16);
    let [x, y] = arm.root;
    const to = aim ? Math.atan2(MIDDLE[1] + aim[1] - arm.root[1] - 60, MIDDLE[0] + aim[0] - arm.root[0]) - tilt : 0;
    const rows: number[][] = [];
    const [left, top, width, height] = part.at;

    for (let joint = 0; joint <= JOINTS; joint++) {
      const s = joint / JOINTS;
      const at = Math.min(joint, JOINTS - 1);
      let angle = angles[at] + Math.sin(time * 1.5 + arm.phase - s * 3.4) * 0.24 * s;
      if (trail > 0.01) {
        const wave = Math.sin(time * 9 + arm.phase - s * 5) * 0.35 * s;
        angle += (closest(behind, angles[12]) + arm.lean + wave - angle) * trail * smooth(0.02, 0.75, s);
      }
      if (stretch) {
        const wave = Math.sin(time * 3.4 - s * 4) * 0.07 + (isMirrored ? -1 : 1) * (0.42 * (0.5 - s) + 0.9 * smooth(0.86, 1, s));
        angle += (closest(to, angles[8]) + wave - angle) * stretch * smooth(0.02, 0.34, s);
      }
      const across = angle + (isMirrored ? -Math.PI / 2 : Math.PI / 2);
      const half = part.width[joint] / 2;
      const [dx, dy] = [Math.cos(across) * half, Math.sin(across) * half];
      const u = (left + s * width) / ATLAS;
      // The upper edge of the strip is the inner side of the arm.
      rows.push([x + dx, y + dy, x - dx, y - dy, u]);
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
    }
    const [v0, v1] = [(top + 0.5) / ATLAS, (top + height - 0.5) / ATLAS];
    for (let joint = 0; joint < JOINTS; joint++) {
      const [ax, ay, bx, by, u0] = rows[joint];
      const [cx, cy, dx, dy, u1] = rows[joint + 1];
      for (const [px, py, u, v] of [[ax, ay, u0, v0], [bx, by, u0, v1], [cx, cy, u1, v0], [cx, cy, u1, v0], [bx, by, u0, v1], [dx, dy, u1, v1]]) this.push(px, py, u, v, tilt);
    }
  }

  private addHead({ time, gaze, open, tilt, velocity }: Pose): void {
    // The head breathes, and stretches a little along the way it swims.
    const breath = Math.sin(time * 1.5) * 0.012;
    const pull = Math.min(0.07, Math.hypot(...velocity) * 0.03);
    const bend = (x: number, y: number): [number, number] => {
      const above = Math.max(0, 760 - y) / 660;
      return [MIDDLE[0] + (x - MIDDLE[0]) * (1 - (breath + pull) * above) + gaze[0] * 16 * above, 760 - (760 - y) * (1 + breath + pull) + gaze[1] * 8 * above];
    };
    const { box, at } = parts.head;
    this.addPatch(box, at, 10, bend, tilt);
    parts.eyes.forEach(({ box: eye, at: place }, index) => {
      // The light narrows across the eye when it blinks.
      const slant = index ? Math.PI - 0.9 : 0.9;
      const [cx, cy] = [index ? 988 : 708, 530];
      const [nx, ny] = [-Math.sin(slant), Math.cos(slant)];
      this.addPatch(eye, place, 4, (x, y) => {
        const off = ((x - cx) * nx + (y - cy) * ny) * (Math.max(0.07, open) - 1);
        return bend(x + nx * off + gaze[0] * 13, y + ny * off + gaze[1] * 9);
      }, tilt);
    });
  }

  private addPatch(box: number[], at: number[], cells: number, bend: (x: number, y: number) => [number, number], tilt: number): void {
    const corner = (column: number, row: number) => {
      const [a, b] = [column / cells, row / cells];
      const [x, y] = bend(box[0] + (box[2] - box[0]) * a, box[1] + (box[3] - box[1]) * b);
      this.push(x, y, (at[0] + at[2] * a) / ATLAS, (at[1] + at[3] * b) / ATLAS, tilt);
    };
    for (let row = 0; row < cells; row++) {
      for (let column = 0; column < cells; column++) {
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) corner(column + a, row + b);
      }
    }
  }

  private push(x: number, y: number, u: number, v: number, tilt: number): void {
    const [dx, dy] = [x - MIDDLE[0], y - MIDDLE[1]];
    this.vertices.push(dx * Math.cos(tilt) - dy * Math.sin(tilt), dx * Math.sin(tilt) + dy * Math.cos(tilt), u, v);
  }
}
