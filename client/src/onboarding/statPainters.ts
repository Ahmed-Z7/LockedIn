import { CYAN, drawIcon, ease, NOISE, VIOLET, type Painter } from './paint';

export type StatKind = 'attention' | 'brain' | 'egypt' | 'class';

const DIGITS = "'Chakra Petch', monospace";

/** The clock face of one screen's worth of attention: two and a half minutes in 2004, 47 seconds now. */
const paintAttention: Painter = (context, width, height, time) => {
  const radius = Math.min(width, height) * 0.36;
  const x = width / 2;
  const y = height / 2;
  const shrink = ease((time - 1.6) / 2.6);
  const seconds = Math.round(150 + (47 - 150) * shrink);
  const color = shrink > 0.5 ? NOISE : CYAN;
  const ticks = 75;
  context.lineCap = 'round';
  for (let i = 0; i < ticks; i++) {
    const angle = -Math.PI / 2 + (i / ticks) * Math.PI * 2;
    const isLit = i / ticks < seconds / 150;
    const gone = !isLit && shrink > 0 ? 1 - Math.min(1, shrink * 1.4) : 1;
    const out = isLit ? 0 : (1 - gone) * radius * 0.16;
    context.globalAlpha = isLit ? 1 : 0.16;
    context.strokeStyle = isLit ? color : VIOLET;
    context.shadowColor = color;
    context.shadowBlur = isLit ? radius * 0.07 : 0;
    context.lineWidth = radius * 0.034;
    context.beginPath();
    context.moveTo(x + Math.cos(angle) * (radius * 0.84 + out), y + Math.sin(angle) * (radius * 0.84 + out));
    context.lineTo(x + Math.cos(angle) * (radius + out), y + Math.sin(angle) * (radius + out));
    context.stroke();
  }
  context.shadowBlur = 0;
  context.globalAlpha = 1;
  context.textAlign = 'center';
  context.direction = 'ltr';
  context.fillStyle = '#fff';
  context.font = `700 ${radius * 0.56}px ${DIGITS}`;
  context.fillText(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, x, y + radius * 0.16);
  context.direction = 'rtl';
  context.font = `600 ${radius * 0.13}px 'Alexandria Variable', sans-serif`;
  context.fillStyle = shrink > 0.5 ? '#ffb3dc' : '#b7e8ff';
  context.globalAlpha = Math.abs(shrink - 0.5) * 2;
  context.fillText(shrink > 0.5 ? 'دلوقتي' : 'سنة 2004', x, y + radius * 0.42);
  context.globalAlpha = 1;
};

let brainDots: { x: number; y: number; order: number }[] | null = null;

function brainShape() {
  if (brainDots) return brainDots;
  const size = 300;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  // A solid brain from the side: overlapping lobes, a cerebellum and a stem.
  context.fillStyle = '#fff';
  const lobes = [[92, 128, 52], [128, 88, 54], [178, 82, 54], [222, 116, 50], [226, 158, 42], [148, 140, 66], [190, 150, 54], [104, 158, 40], [150, 178, 38]];
  for (const [x, y, r] of lobes) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }
  context.beginPath();
  context.ellipse(222, 208, 36, 24, -0.2, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(160, 190);
  context.quadraticCurveTo(186, 232, 178, 274);
  context.lineTo(204, 274);
  context.quadraticCurveTo(204, 230, 198, 190);
  context.fill();
  // Folds
  context.globalCompositeOperation = 'destination-out';
  context.lineWidth = 6;
  context.lineCap = 'round';
  for (const fold of ['M54 142C90 128 104 150 128 132S150 92 184 104', 'M112 50C120 80 100 92 112 112', 'M176 40C164 72 200 78 192 112S230 128 262 116', 'M80 184C112 160 140 186 168 164S216 150 254 172', 'M150 120C168 132 160 150 184 148', 'M186 196C206 184 232 184 258 196', 'M196 212C216 206 236 206 250 214'])
    context.stroke(new Path2D(fold));
  const { data } = context.getImageData(0, 0, size, size);
  brainDots = [];
  for (let row = 0; row < size; row += 6)
    for (let column = 0; column < size; column += 6)
      if (data[(row * size + column) * 4 + 3] > 128)
        brainDots.push({ x: column / size - 0.52, y: row / size - 0.5, order: (Math.sin(column * 12.9 + row * 78.2) * 43758.5) % 1 });
  return brainDots;
}

/** A brain made of light. Short videos hit it one after another, and its signal turns to noise. */
const paintBrain: Painter = (context, width, height, time) => {
  const size = Math.min(width, height) * 0.86;
  const x = width / 2;
  const y = height / 2;
  const rot = ease((time - 1) / 5) * 0.62;
  const dot = size * 0.0068;
  for (const spot of brainShape()) {
    const isNoise = Math.abs(spot.order) < rot;
    const wave = Math.sin(time * 3 - spot.x * 14 + spot.y * 6);
    const shake = isNoise ? Math.sin(time * 19 + spot.order * 90) * size * 0.007 : 0;
    context.globalAlpha = isNoise ? 0.3 + 0.5 * Math.abs(Math.sin(time * 5 + spot.order * 40)) : 0.55 + wave * 0.45;
    context.fillStyle = isNoise ? NOISE : wave > 0.7 ? CYAN : VIOLET;
    context.beginPath();
    context.arc(x + spot.x * size + shake, y + spot.y * size, dot * (isNoise ? 0.85 : 1.12), 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
};

const drawPhone = (context: CanvasRenderingContext2D, x: number, y: number, tall: number, isLit: boolean, time: number, seed: number) => {
  const wide = tall * 0.52;
  context.lineWidth = Math.max(1, tall * 0.045);
  context.strokeStyle = isLit ? '#ffc2e4' : '#4b4a94';
  context.fillStyle = isLit ? NOISE : '#191b46';
  context.beginPath();
  context.roundRect(x - wide / 2, y - tall / 2, wide, tall, tall * 0.1);
  context.fill();
  context.stroke();
  if (!isLit || tall < 16) return;
  context.save();
  context.clip();
  const slide = ((time * (0.7 + (seed % 5) * 0.14) + seed * 0.37) % 1) * tall;
  context.fillStyle = 'rgba(80, 20, 190, 0.55)';
  context.fillRect(x - wide / 2, y - tall / 2 - slide, wide, tall * 0.94);
  context.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const shift of [0, tall]) {
    context.beginPath();
    context.arc(x, y + shift - slide, wide * 0.17, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
};

/** One phone, then the view pulls back over a country where almost every second one is scrolling. */
const paintEgypt: Painter = (context, width, height, time) => {
  const pull = ease((time - 0.9) / 3.6);
  const near = Math.min(width * 0.5, height * 0.5);
  const far = Math.max(17, Math.min(width, height) * 0.036);
  const cell = near * Math.pow(far / near, pull);
  const rowHeight = cell * 1.5;
  const columns = Math.ceil(width / cell / 2) + 1;
  const rows = Math.ceil(height / rowHeight / 2) + 1;
  for (let row = -rows; row <= rows; row++)
    for (let column = -columns; column <= columns; column++) {
      const isFirst = row === 0 && column === 0;
      const alpha = isFirst ? 1 : ease(pull * 1.7 - 0.1);
      if (alpha <= 0.01) continue;
      // 47.7% of the population: 10 lit phones in every 21
      const place = (((column * 8 + row * 13) % 21) + 21) % 21;
      const isLit = isFirst || (place * 10) % 21 < 10;
      context.globalAlpha = alpha * (isLit ? 1 : 0.75);
      drawPhone(context, width / 2 + column * cell, height / 2 + row * rowHeight, cell * 1.16, isLit, time, Math.abs(column * 7 + row * 3));
    }
  context.globalAlpha = 1;
};

/** Twenty students in class. Thirteen of them are pulled out by their own phone. */
const paintClass: Painter = (context, width, height, time) => {
  const columns = 5;
  const rows = 4;
  const cell = Math.min(width / (columns + 0.4), height / (rows * 1.12));
  const order = [7, 2, 13, 18, 5, 10, 0, 16, 9, 3, 14, 11, 19];
  for (let i = 0; i < 20; i++) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const x = width / 2 + (column - (columns - 1) / 2) * cell;
    const y = height / 2 + (row - (rows - 1) / 2) * cell * 1.08;
    const turn = order.indexOf(i);
    const lost = turn < 0 ? 0 : ease((time - 0.8 - turn * 0.24) / 0.5);
    const color = lost > 0.5 ? NOISE : CYAN;
    const nod = lost * cell * 0.05;
    context.fillStyle = color;
    context.globalAlpha = lost > 0.5 ? 1 : 0.85;
    context.shadowColor = color;
    context.shadowBlur = cell * 0.12;
    context.beginPath();
    context.arc(x + nod * 0.6, y - cell * 0.2 + nod, cell * 0.125, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(x - cell * 0.23, y + cell * 0.22);
    context.quadraticCurveTo(x - cell * 0.22, y - cell * 0.04, x, y - cell * 0.04);
    context.quadraticCurveTo(x + cell * 0.22, y - cell * 0.04, x + cell * 0.23, y + cell * 0.22);
    context.fill();
    context.shadowBlur = 0;
    context.globalAlpha = 1;
    context.fillStyle = '#3a3787';
    context.fillRect(x - cell * 0.36, y + cell * 0.23, cell * 0.72, cell * 0.055);
    if (lost > 0) {
      context.globalAlpha = lost;
      drawPhone(context, x + cell * 0.27, y + cell * 0.08, cell * 0.33, true, time, i);
      if (Math.sin(time * 4 + i) > 0.55) drawIcon(context, 'heart', x + cell * 0.3, y - cell * 0.24, cell * 0.16, '#ff9ed2');
      context.globalAlpha = 1;
    }
  }
};

export const STAT_PAINTERS: Record<StatKind, Painter> = { attention: paintAttention, brain: paintBrain, egypt: paintEgypt, class: paintClass };
