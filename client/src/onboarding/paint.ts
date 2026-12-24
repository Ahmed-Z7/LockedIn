export type Painter = (context: CanvasRenderingContext2D, width: number, height: number, time: number) => void;

export const VIOLET = '#8f6bff';
export const CYAN = '#38c6ff';
/** The colour of distraction. It never appears once the visitor is locked in. */
export const NOISE = '#ff3fa8';

/** 0 to 1 with a soft start and end. */
export const ease = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

export type IconName = 'lock' | 'brain' | 'cards' | 'calendar' | 'trophy' | 'people' | 'heart' | 'play' | 'bell' | 'bolt' | 'chat' | 'chart';

/** Line icons from the brand's posters, centred on x, y. */
export function drawIcon(context: CanvasRenderingContext2D, icon: IconName, x: number, y: number, size: number, color = '#fff'): void {
  const u = size / 24;
  context.save();
  context.translate(x - size / 2, y - size / 2);
  context.scale(u, u);
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 1.9;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const stroke = (path: string) => context.stroke(new Path2D(path));
  const fill = (path: string) => context.fill(new Path2D(path));
  switch (icon) {
    case 'lock':
      stroke('M7.5 11V7.5a4.5 4.5 0 0 1 9 0V11');
      fill('M6.5 10.5h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM12 13.6a1.6 1.6 0 0 0-.8 3V18.6h1.6V16.6a1.6 1.6 0 0 0-.8-3z');
      break;
    case 'brain':
      stroke('M12 5a3 3 0 0 0-5.9-.6A3.6 3.6 0 0 0 3.6 9 3.7 3.7 0 0 0 4 14.4 3.7 3.7 0 0 0 8 19a3 3 0 0 0 4-1.4zM12 5a3 3 0 0 1 5.9-.6A3.6 3.6 0 0 1 20.4 9a3.7 3.7 0 0 1-.4 5.4A3.7 3.7 0 0 1 16 19a3 3 0 0 1-4-1.4zM8 9.5c1 0 1.8.6 2 1.5M16 9.5c-1 0-1.8.6-2 1.5M8.4 15c.8 0 1.4-.3 1.8-1M15.6 15c-.8 0-1.4-.3-1.8-1');
      break;
    case 'cards':
      stroke('M9 4.2h9.4a1.8 1.8 0 0 1 1.8 1.8v11M5.6 7.4h9a1.8 1.8 0 0 1 1.8 1.8v9a1.8 1.8 0 0 1-1.8 1.8h-9a1.8 1.8 0 0 1-1.8-1.8v-9a1.8 1.8 0 0 1 1.8-1.8zM7.6 14l1.8 1.8 3.4-3.8');
      break;
    case 'calendar':
      stroke('M5.5 5h13a2 2 0 0 1 2 2v11.500a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.500 10h17M8 2.800v4M16 2.800v4M8.500 15l2.300 2.200 4.700-4.700');
      break;
    case 'trophy':
      stroke('M7.500 3.500h9V10a4.500 4.500 0 0 1-9 0zM7.500 5.500H4a4 4 0 0 0 4 5M16.500 5.500H20a4 4 0 0 1-4 5M12 14.500v3.500M8 20.500h8M9.500 20.500c0-1.600 1-2.500 2.500-2.500s2.500.9 2.500 2.500');
      break;
    case 'people':
      stroke('M9 11.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM2.800 19.500c0-3 2.600-5.200 6.200-5.200s6.200 2.200 6.200 5.200M16 5.200a3.200 3.200 0 0 1 0 6.200M18 14.800c2 .7 3.200 2.400 3.200 4.700');
      break;
    case 'heart':
      fill('M12 20.500C5 15.500 2.500 12 2.500 8.500A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 2c0 3.500-2.500 7-9.500 12z');
      break;
    case 'play':
      fill('M7 4.500v15a1 1 0 0 0 1.500.86l12-7.500a1 1 0 0 0 0-1.720l-12-7.500A1 1 0 0 0 7 4.500z');
      break;
    case 'bell':
      fill('M12 3a6 6 0 0 0-6 6v4l-2 3.500h16L18 13V9a6 6 0 0 0-6-6zM9.500 18.500a2.600 2.600 0 0 0 5 0z');
      break;
    case 'bolt':
      fill('M13.500 2 4.500 13.500h6L9.500 22l9.500-12h-6.300z');
      break;
    case 'chat':
      stroke('M5 4.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8 10.500h.1M12 10.500h.1M16 10.500h.1');
      break;
    case 'chart':
      stroke('M4 20.500h16.500M7 17v-4M12 17V9M17 17V5');
      break;
  }
  context.restore();
}

export const REEL_KINDS = 8;
const REEL_COLORS = [
  ['#ff3fa8', '#7a1bff'], ['#19c9ff', '#2b2bff'], ['#b13dff', '#ff5fc4'], ['#2affd5', '#1766ff'],
  ['#ff4fd8', '#3a16c9'], ['#5b7bff', '#c44dff'], ['#00b3ff', '#8f2bff'], ['#ff6fb7', '#4a2bff'],
];

/** One loud, empty short video. No real app is shown. */
export function drawReel(context: CanvasRenderingContext2D, width: number, height: number, kind: number): void {
  const [top, bottom] = REEL_COLORS[kind % REEL_COLORS.length];
  const back = context.createLinearGradient(0, 0, width * 0.4, height);
  back.addColorStop(0, top);
  back.addColorStop(1, bottom);
  context.fillStyle = back;
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(width / 2, height * 0.42);
  context.fillStyle = 'rgba(255,255,255,0.22)';
  context.strokeStyle = 'rgba(255,255,255,0.5)';
  context.lineWidth = width * 0.05;
  if (kind % 4 === 0) {
    for (let i = 0; i < 12; i++) {
      context.rotate(Math.PI / 6);
      context.fillRect(width * 0.16, -width * 0.03, width * 0.5, width * 0.06);
    }
  } else if (kind % 4 === 1) {
    for (let i = 1; i < 6; i++) {
      context.beginPath();
      context.arc(0, 0, i * width * 0.11, 0, Math.PI * 2);
      context.stroke();
    }
  } else if (kind % 4 === 2) {
    // A dancing figure
    context.beginPath();
    context.arc(0, -width * 0.32, width * 0.13, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = width * 0.09;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke(new Path2D(`M${-width * 0.3} ${-width * 0.28}L0 ${-width * 0.08}L${width * 0.32} ${-width * 0.22}M0 ${-width * 0.08}L0 ${width * 0.22}L${-width * 0.2} ${width * 0.55}M0 ${width * 0.22}L${width * 0.24} ${width * 0.5}`));
  } else {
    context.fillStyle = 'rgba(255,255,255,0.9)';
    context.font = `800 ${width * 0.36}px Alexandria, sans-serif`;
    context.textAlign = 'center';
    context.fillText(kind === 3 ? '؟!' : 'WOW', 0, width * 0.1, width * 0.86);
  }
  context.restore();
  const buttons: IconName[] = ['heart', 'chat', 'bolt'];
  buttons.forEach((icon, i) => drawIcon(context, icon, width * 0.87, height * (0.58 + i * 0.11), width * 0.14, 'rgba(255,255,255,0.95)'));
  context.fillStyle = 'rgba(255,255,255,0.85)';
  context.fillRect(width * 0.07, height * 0.87, width * 0.5, height * 0.018);
  context.fillStyle = 'rgba(255,255,255,0.5)';
  context.fillRect(width * 0.07, height * 0.905, width * 0.34, height * 0.014);
  context.fillStyle = 'rgba(255,255,255,0.35)';
  context.fillRect(0, height * 0.985, width, height * 0.015);
  context.fillStyle = '#fff';
  context.fillRect(0, height * 0.985, width * (0.2 + (kind % 5) * 0.14), height * 0.015);
}
