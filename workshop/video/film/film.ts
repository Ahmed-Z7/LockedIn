import '@fontsource-variable/alexandria';
import '@fontsource/chakra-petch/latin-700.css';
import clipLengths from './clips.json';
import logoDarkUrl from '../src/experience/logo-dark.png';
import logoLightUrl from '../src/experience/logo-light.png';
import { LOOKS, OctopusStage, type Look } from '../src/experience/OctopusStage';
import { CYAN, drawIcon, ease, NOISE } from '../src/experience/paint';
import { STAT_PAINTERS } from '../src/experience/statPainters';
import { drawStudent, PHONE } from './student';

/** The film as a function of time: frame(t) draws second t, so it can be rendered in any order and in pieces. */
const WIDTH = 1920;
const HEIGHT = 1080;
export const FPS = 30;
export const LENGTH = 127.6;

const screen = document.getElementById('film') as HTMLCanvasElement;
screen.width = WIDTH;
screen.height = HEIGHT;
const c = screen.getContext('2d')!;
const glass = document.createElement('canvas');
glass.width = WIDTH;
glass.height = HEIGHT;
const stage = new OctopusStage(glass, false, { pixelRatio: 1, keep: true });
stage.setSize(WIDTH, HEIGHT);
const inside = stage as unknown as { stormDistance: number; movePanels(time: number): void };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (t: number, from: number, to: number) => ease((t - from) / (to - from));
const blend = (a: Look, b: Look, t: number): Look => {
  const look = { ...a };
  for (const key of Object.keys(a) as (keyof Look)[]) look[key] = mix(a[key], b[key], t);
  return look;
};

const image = (url: string) => {
  const picture = new Image();
  picture.src = url;
  return picture;
};
const logos = { light: image(logoLightUrl), dark: image(logoDarkUrl) };

function drawLogo(kind: 'light' | 'dark', x: number, y: number, width: number, alpha = 1): void {
  c.globalAlpha = alpha;
  c.drawImage(logos[kind], x - width / 2, y - (width * 105) / 805, width, (width * 210) / 805);
  c.globalAlpha = 1;
}

type TextStyle = { size: number; color?: string; accent?: string; align?: 'center' | 'right'; at?: number; out?: number; pace?: number; glow?: string; weight?: number };

/** Arabic words that rise one after another. Words between stars take the accent colour. */
function words(text: string, x: number, y: number, t: number, { size, color = '#fff', accent = CYAN, align = 'center', at = 0, out = 99, pace = 0.09, glow, weight = 800 }: TextStyle): void {
  c.save();
  c.direction = 'rtl';
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  c.font = `${weight} ${size}px 'Alexandria Variable', sans-serif`;
  const list = text.split(' ').map((raw) => ({ word: raw.replace(/\*/g, ''), isAccent: raw.startsWith('*') }));
  const space = size * 0.27;
  const widths = list.map(({ word }) => c.measureText(word).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + space * (list.length - 1);
  let right = align === 'center' ? x + total / 2 : x;
  list.forEach(({ word, isAccent }, index) => {
    const seen = between(t, at + index * pace, at + index * pace + 0.35) * (1 - between(t, out, out + 0.25));
    c.globalAlpha = seen;
    c.fillStyle = isAccent ? accent : color;
    if (glow) {
      c.shadowColor = glow;
      c.shadowBlur = size * 0.4;
    }
    c.fillText(word, right, y + (1 - between(t, at + index * pace, at + index * pace + 0.35)) * size * 0.45);
    right -= widths[index] + space;
  });
  c.restore();
}

function digits(text: string, x: number, y: number, size: number, color: string, glow?: string): void {
  c.save();
  c.direction = 'ltr';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${size}px 'Chakra Petch', monospace`;
  c.fillStyle = color;
  if (glow) {
    c.shadowColor = glow;
    c.shadowBlur = size * 0.35;
  }
  c.fillText(text, x, y);
  c.restore();
}

function night(): void {
  const back = c.createRadialGradient(960, 480, 0, 960, 480, 1250);
  back.addColorStop(0, '#221a5e');
  back.addColorStop(0.5, '#12123c');
  back.addColorStop(1, '#0a0b22');
  c.fillStyle = back;
  c.fillRect(0, 0, WIDTH, HEIGHT);
}

function day(): void {
  const back = c.createLinearGradient(1300, 0, 700, HEIGHT);
  back.addColorStop(0, '#ffffff');
  back.addColorStop(0.55, '#eeebff');
  back.addColorStop(1, '#d9d4ff');
  c.fillStyle = back;
  c.fillRect(0, 0, WIDTH, HEIGHT);
}

function octopus(look: Look, t: number, isLight: boolean): void {
  stage.setLight(isLight);
  Object.assign(stage.look, look);
  stage.render(t, 0);
  c.drawImage(glass, 0, 0);
}

/** A readable shade under words that sit on a busy picture. */
function shade(y: number, height: number, alpha: number): void {
  const veil = c.createLinearGradient(0, y - height / 2, 0, y + height / 2);
  veil.addColorStop(0, 'rgba(8,8,28,0)');
  veil.addColorStop(0.5, `rgba(8,8,28,${alpha})`);
  veil.addColorStop(1, 'rgba(8,8,28,0)');
  c.fillStyle = veil;
  c.fillRect(0, y - height / 2, WIDTH, height);
}

/** The desk, lifted a little so the captions sit below the hands and the phone. */
const DESK_LIFT = 64;
function desk(time: number, mood: Parameters<typeof drawStudent>[2]): void {
  c.save();
  c.translate(0, -DESK_LIFT);
  drawStudent(c, time, mood);
  c.fillStyle = '#241d66';
  c.fillRect(0, HEIGHT - 1, WIDTH, DESK_LIFT + 1);
  c.restore();
}

const clockAt = (minutes: number) => `${Math.floor(minutes / 60) % 24}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;

/** How far the videos have flown by second t of their scene, and how fast they go. */
const stormSpeed = (t: number) => 1.2 + Math.pow(Math.max(0, t) / 8, 2) * 8;
const stormDistance = (t: number) => (1.2 * t + (Math.pow(t / 8, 3) * 64) / 3) * 2.2;

/** The largest size, up to `size`, at which the text fits in `room`. */
const fit = (text: string, size: number, room: number) => {
  c.font = `800 ${size}px 'Alexandria Variable', sans-serif`;
  return Math.min(size, (size * room) / c.measureText(text).width);
};

/** Recordings of the app, stored as one JPEG for every 1/30 s in clips/<name>/. */
type Clip = keyof typeof clipLengths;
const pictures = new Map<string, HTMLImageElement>();
const waiting = new Set<Promise<void>>();

function clipFrame(clip: Clip, seconds: number): HTMLImageElement | null {
  const at = Math.min(clipLengths[clip] - 1, Math.max(0, Math.floor(seconds * 30 + 0.001)));
  const load = (index: number) => {
    const key = `/video/clips/${clip}/${String(index).padStart(5, '0')}.jpg`;
    let picture = pictures.get(key);
    if (!picture) {
      picture = image(key);
      pictures.set(key, picture);
      if (pictures.size > 80) pictures.delete(pictures.keys().next().value!);
    }
    return picture;
  };
  const picture = load(at);
  if (at + 1 < clipLengths[clip]) load(at + 1);
  if (picture.complete && picture.naturalWidth) return picture;
  waiting.add(picture.decode().catch(() => { throw new Error(`Missing frame of ${clip}`); }));
  return null;
}

type Box = { x: number; y: number; width: number; height: number };
/** The part of the recording to show, as fractions of it. */
type Crop = { x: number; y: number; zoom: number };

/** A recording inside a glowing window. `bar` is the height of the browser bar above it. */
function appWindow(clip: Clip, seconds: number, { x, y, width, height }: Box, { alpha = 1, bar = 38, crop = { x: 0.5, y: 0.5, zoom: 1 }, round = 22 }: { alpha?: number; bar?: number; crop?: Crop; round?: number } = {}): void {
  const picture = clipFrame(clip, seconds);
  if (!picture || alpha <= 0) return;
  c.save();
  c.globalAlpha = alpha;
  if (round > 0.5) {
    c.shadowColor = '#7a4dff';
    c.shadowBlur = 60;
    c.fillStyle = '#17153f';
    c.beginPath();
    c.roundRect(x, y - bar, width, height + bar, round);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(160,130,255,0.75)';
    c.lineWidth = 3;
    c.stroke();
    c.clip();
  }
  if (bar > 1) {
    ['#8f6bff', '#6059d2', '#38c6ff'].forEach((color, index) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x + 28 + index * 24, y - bar / 2, 7, 0, Math.PI * 2);
      c.fill();
    });
  }
  const seenWidth = picture.naturalWidth / crop.zoom;
  const seenHeight = (seenWidth * height) / width;
  c.drawImage(picture, (picture.naturalWidth - seenWidth) * crop.x, (picture.naturalHeight - seenHeight) * crop.y, seenWidth, seenHeight, x, y, width, height);
  c.restore();
}

const WINDOW: Box = { x: 80, y: 190, width: 1190, height: 669 };

type Shot = { clip: Clip; from: number; at: number; pace?: number; crop?: Crop };
type Beat = { from: number; ask: string; answer: string[]; shots: Shot[]; note?: string };

/** One "does he want…? it's there" beat: the question, the screen that answers it, and the octopus pointing at it. */
const beat = ({ from, ask, answer, shots, note }: Beat): Scene => ({
  from,
  draw: (t) => {
    night();
    const shown = [...shots].reverse().find((shot) => t >= shot.at) ?? shots[0];
    octopus({ ...LOOKS.lock, padlock: 0, reach: 0.9, x: 2.45, y: -1.05, scale: 0.5, camZ: 8.4, floor: 0.8, turn: -0.38 + Math.sin(t * 1.4) * 0.08 }, from + t, false);
    const rise = between(t, 0.1, 0.6);
    const own = t - shown.at;
    const swap = shown === shots[0] ? 1 : between(own, 0, 0.25);
    appWindow(shown.clip, shown.from + Math.max(0, own) * (shown.pace ?? 1), { ...WINDOW, y: WINDOW.y + (1 - rise) * 160 }, { alpha: rise * (0.3 + swap * 0.7), crop: shown.crop });
    const x = 1595;
    words(ask, x, 235, t, { size: fit(ask, 84, 560), accent: '#ff7cc4', glow: '#0a0b22' });
    answer.forEach((line, index) => words(line, x, 370 + index * 76, t, { size: fit(line, 52, 560), at: 0.9 + index * 0.45, pace: 0.07, weight: 700 }));
    if (note) words(note, WINDOW.x + WINDOW.width / 2, 912, t, { size: 26, at: 0.6, color: '#8f8dc4', weight: 500 });
  },
});

/** The slogan, in two lines under the octopus. */
function slogan(y: number, t: number, at: number): void {
  c.save();
  c.globalAlpha = between(t, at, at + 0.3);
  digits('YOUR FOCUS KICKS IN', 960, y, 76, '#ffffff', '#7a4dff');
  c.globalAlpha = between(t, at + 0.5, at + 0.8);
  digits('THE MOMENT YOU ARE LOCKED IN', 960, y + 92, 76, CYAN, '#7a4dff');
  c.restore();
}

type Scene = { from: number; draw: (t: number, length: number) => void };

const SCENES: Scene[] = [
  {
    // One evening, with a book open
    from: 0,
    draw: (t) => {
      const buzz = between(t, 3.4, 3.5) * (1 - between(t, 4.4, 4.7));
      const lost = between(t, 4.2, 4.8);
      const dive = Math.pow(between(t, 5, 6.1), 2);
      const zoom = 1 + t * 0.008 + dive * 11;
      c.save();
      c.translate(mix(960, WIDTH * PHONE.x, dive ? 1 : 0), mix(540, HEIGHT * PHONE.y - DESK_LIFT, dive ? 1 : 0));
      const scale = zoom;
      c.scale(scale, scale);
      c.translate(-mix(960, WIDTH * PHONE.x, dive ? 1 : 0), -mix(540, HEIGHT * PHONE.y - DESK_LIFT, dive ? 1 : 0));
      desk(t, { lost, buzz, focus: 0 });
      c.restore();
      if (t < 5.2) {
        shade(990, 230, 0.85);
        words('الساعة 8. الكتاب مفتوح، وأخيرًا هذاكر.', 960, 984, t, { size: 66, at: 0.5, out: 3.2 });
        words('"ثانية واحدة بس أشوف مين."', 960, 984, t, { size: 66, at: 3.7, out: 5 });
      }
      c.fillStyle = `rgba(255,63,168,${between(t, 5.75, 6.05)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
    },
  },
  {
    // The endless feed
    from: 6,
    draw: (t) => {
      night();
      inside.stormDistance = stormDistance(t);
      octopus({ ...LOOKS.feed, stormSpeed: stormSpeed(t), camZ: mix(7.4, 5.4, between(t, 0, 8)) }, t, false);
      const isLoud = t > 5.4;
      const jolt = isLoud ? 7 : 0;
      c.save();
      c.translate(Math.sin(t * 91) * jolt, Math.cos(t * 77) * jolt);
      c.fillStyle = 'rgba(8,8,28,0.34)';
      c.fillRect(0, 0, WIDTH, HEIGHT);
      const line = { size: 100, glow: '#0a0b22', pace: 0.05 };
      words('سحبة واحدة كمان.', 960, 330, t, { ...line, at: 0.4, out: 2.2 });
      words('كمان واحدة وهقوم.', 960, 330, t, { ...line, at: 2.5, out: 4.1 });
      words('طب آخر واحدة.', 960, 330, t, { ...line, at: 4.4, out: 5.4 });
      if (isLoud) words('كمان. كمان. كمان. كمان.', 960, 330, t, { ...line, size: 122, at: 5.6, pace: 0.22, accent: NOISE });
      const videos = Math.round(1 + stormDistance(t) * 1.55);
      digits(clockAt(20 * 60 + (videos - 1) * 1.5), 1210, 640, 210, '#fff', NOISE);
      digits(String(videos), 640, 640, 210, '#fff', NOISE);
      words('الساعة', 1210, 795, t, { size: 46, at: 0 });
      words('فيديو', 640, 795, t, { size: 46, at: 0 });
      c.restore();
      c.fillStyle = `rgba(255,255,255,${between(t, 7.75, 8)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
    },
  },
  {
    // Two and a half hours later, the same page
    from: 14,
    draw: (t) => {
      c.save();
      c.translate(960, 540);
      c.scale(1.05 + t * 0.012, 1.05 + t * 0.012);
      c.translate(-960, -540);
      desk(t + 9, { lost: 1, buzz: 0, focus: 0 });
      c.restore();
      digits('22:38', 455, 500, 170, '#fff', NOISE);
      shade(990, 230, 0.85);
      words('الساعة بقت عشرة ونص، والكتاب لسه على نفس الصفحة.', 960, 984, t, { size: 62, at: 0.25, pace: 0.07 });
      c.fillStyle = `rgba(255,255,255,${1 - between(t, 0, 0.35)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
    },
  },
  {
    from: 16.8,
    draw: (t) => {
      night();
      c.save();
      c.translate(-20, 10);
      STAT_PAINTERS.brain(c, 1060, 1060, t * 1.6);
      c.restore();
      digits('BRAIN ROT', 1370, 390, 158, '#ff7cc4', NOISE);
      words('كلمة سنة 2024 عند أكسفورد.', 1370, 545, t, { size: 56, at: 0.3 });
      words('الاسم اللي الناس سمّته', 1370, 670, t, { size: 46, at: 1.3, color: '#d6d5f5', weight: 600 });
      words('للي بيعمله السحب في دماغنا.', 1370, 740, t, { size: 46, at: 1.6, color: '#d6d5f5', weight: 600 });
    },
  },
  {
    from: 20.6,
    draw: (t) => {
      night();
      c.save();
      c.translate(40, 60);
      STAT_PAINTERS.attention(c, 960, 960, 1.6 + (t - 0.3) * 1.35);
      c.restore();
      words('تركيزنا على شاشة واحدة', 1380, 420, t, { size: 64 });
      words('كان دقيقتين ونص.', 1380, 520, t, { size: 64, at: 0.4 });
      words('بقى *47* *ثانية.*', 1380, 660, t, { size: 104, at: 2.2, accent: '#ff7cc4' });
      words('د. جلوريا مارك، جامعة كاليفورنيا في إرفاين', 1380, 800, t, { size: 30, at: 2.6, color: '#b3b2dc', weight: 500 });
    },
  },
  {
    from: 25,
    draw: (t) => {
      night();
      STAT_PAINTERS.egypt(c, WIDTH, HEIGHT, t * 1.35 + 0.35);
      const seen = between(t, 1.5, 2.2);
      c.fillStyle = `rgba(10,11,34,${0.8 * seen})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      c.globalAlpha = seen;
      digits((57.5 * between(t, 1.5, 2.9)).toFixed(1), 960, 440, 330, '#ff7cc4', NOISE);
      c.globalAlpha = 1;
      words('مليون حساب سوشيال في مصر لوحدها.', 960, 700, t, { size: 74, at: 1.9 });
      words('DataReportal، أكتوبر 2026', 960, 810, t, { size: 30, at: 2.4, color: '#b3b2dc', weight: 500 });
    },
  },
  {
    from: 29.2,
    draw: (t) => {
      night();
      c.save();
      c.translate(70, 80);
      STAT_PAINTERS.class(c, 940, 920, t * 1.5 + 0.4);
      c.restore();
      digits('65%', 1430, 370, 270, '#ff7cc4', NOISE);
      words('من الطلاب جهازهم', 1430, 585, t, { size: 66, at: 0.4 });
      words('بيشتتهم في الحصة.', 1430, 685, t, { size: 66, at: 0.7 });
      words('PISA\u00a02022، متوسط OECD، حصص الرياضيات', 1430, 800, t, { size: 30, at: 1.2, color: '#b3b2dc', weight: 500 });
    },
  },
  {
    // Everything stops
    from: 33,
    draw: (t) => {
      c.fillStyle = '#05050d';
      c.fillRect(0, 0, WIDTH, HEIGHT);
      words('لقينا الطلبة مش عارفة تذاكر.', 960, 480, t, { size: 92, at: 0.2, pace: 0.1, out: 2.1 });
      if (t > 2.3) octopus({ ...LOOKS.form, camZ: 8.2, gather: 0, dust: 0, floor: 0, body: 0.02, eyes: between(t, 2.35, 3), turn: 0.35 }, t - 5.4, false);
      words('فقررنا *نحبسهم.*', 960, 820, t, { size: 110, at: 2.6, pace: 0.2, out: 5.1 });
      words('غصب عنهم، جوه الأبلكيشن.', 960, 950, t, { size: 60, at: 3.4, pace: 0.12, out: 5.1 });
    },
  },
  {
    // Dust becomes the octopus, and the lock shuts
    from: 38.4,
    draw: (t) => {
      night();
      c.fillStyle = `rgba(5,5,13,${1 - between(t, 0, 1.4)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      const lock = between(t, 3.2, 3.9);
      const look = blend({ ...LOOKS.form, camZ: 8.2 }, { ...LOOKS.lock, camZ: 7.9, y: 0.5 }, lock);
      Object.assign(look, {
        gather: between(t, 0, 1.9),
        dust: 1 - between(t, 2.2, 3),
        body: Math.max(0.02, between(t, 1.5, 2.7)),
        eyes: 1,
        floor: between(t, 0.6, 2.2),
        padlock: lock,
        shut: between(t, 4, 4.15),
        turn: (1 - between(t, 0, 2.4)) * 0.35,
      });
      octopus(look, t, false);
      const flash = between(t, 4.05, 4.15) * (1 - between(t, 4.15, 4.6));
      c.fillStyle = `rgba(150,120,255,${flash * 0.55})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      words('يعني إيه؟ الطالب بيدخل، وبيتعمله *Lock\u00a0In.*', 960, 935, t, { size: 68, at: 0.7, pace: 0.12, out: 3.85 });
      slogan(870, t, 4.2);
    },
  },
  {
    // The real start of a focus session: the window grows until it is the whole screen
    from: 45.6,
    draw: (t) => {
      night();
      const grow = between(t, 1.45, 2.5);
      const from: Box = { x: 310, y: 130, width: 1300, height: 731 };
      const box = { x: mix(from.x, 0, grow), y: mix(from.y, 0, grow), width: mix(from.width, WIDTH, grow), height: mix(from.height, HEIGHT, grow) };
      appWindow('session', t, box, { bar: 38 * (1 - grow), round: 22 * (1 - grow), alpha: between(t, 0, 0.3) });
      words('بيدوس على جلسة التركيز...', 960, 965, t, { size: 60, at: 0.1, pace: 0.07, out: 1.5 });
      if (t > 6.2) {
        shade(985, 230, 0.9 * between(t, 6.2, 6.6) * (1 - between(t, 10.6, 10.9)));
        words('والأبلكيشن ياخد الشاشة كلها.', 960, 990, t, { size: 64, at: 6.4, out: 10.6 });
      }
      if (t > 10.9) {
        shade(985, 230, 0.92);
        words('خلاص. بقى *محبوس* على المذاكرة.', 960, 990, t, { size: 64, at: 11 });
      }
    },
  },
  {
    // He tries to leave
    from: 59,
    draw: (t) => {
      const jolt = t > 0.8 && t < 1.3 ? (1.3 - t) * 24 : 0;
      c.fillStyle = '#05050d';
      c.fillRect(0, 0, WIDTH, HEIGHT);
      c.save();
      c.translate(Math.sin(t * 91) * jolt, Math.cos(t * 77) * jolt);
      // Leaving full screen shrinks the window; snapping back fills the screen again
      const out = between(t, 0.8, 1) * (1 - between(t, 4.35, 4.75));
      appWindow('breach', t, { x: mix(0, 205, out), y: mix(0, 78, out), width: mix(WIDTH, 1510, out), height: mix(HEIGHT, 849, out) }, { bar: 38 * out, round: 22 * out });
      c.restore();
      shade(985, 230, t > 0.8 && t < 4.6 ? 0 : 0.92);
      words('يحاول يخرج؟', 960, 990, t, { size: 72, at: 0, out: 1 });
      words('الإنذار بيضرب، والتشتيت بيتحسب عليه، ولازم يرجع.', 960, 1004, t, { size: 60, at: 1.3, pace: 0.1, out: 4.6 });
      words('ومش بيخلص غير لما *ينجح* في الاختبار.', 960, 990, t, { size: 64, at: 4.9, pace: 0.09 });
    },
  },
  {
    from: 66.4,
    draw: (t) => {
      night();
      octopus({ ...LOOKS.lock, camZ: 9.2, y: 0.62, turn: Math.sin(t * 0.8) * 0.12 }, 66.4 + t, false);
      words('وعشان نحبسه، كان لازم نخليه *عايز* يذاكر.', 960, 850, t, { size: 66, at: 0.1, pace: 0.1 });
      words('فجمعناله كل حاجة في مكان واحد.', 960, 960, t, { size: 66, at: 2, pace: 0.1 });
    },
  },
  beat({ from: 71.2, ask: 'عايز يذاكر؟', answer: ['المادة موجودة،', 'ومقسومة 10 مستويات.'], shots: [{ clip: 'levels', from: 0.4, at: 0 }, { clip: 'study', from: 0.3, at: 2.5 }] }),
  beat({ from: 76, ask: 'عايز AI؟', answer: ['زِد موجود، ومن نفس', 'المادة يعمله خريطة', 'وكروت مراجعة.'], shots: [{ clip: 'study', from: 2.7, at: 0 }] }),
  beat({ from: 81, ask: 'عايز يمتحن؟', answer: ['الامتحانات موجودة،', 'بعد كل جلسة.'], shots: [{ clip: 'quiz', from: 0.3, at: 0, pace: 1.7 }] }),
  beat({ from: 86, ask: 'عايز يلعب؟', answer: ['ألعاب في البريك،', 'وXP على كل جلسة.', 'يلعب وهو بيتعلم.'], shots: [{ clip: 'games', from: 0.1, at: 0 }] }),
  beat({ from: 91.8, ask: 'مبيذاكرش لوحده؟', answer: ['عملناله الكوميونتي.', 'جروبات، وشات، ومهام.', 'محبوسين سوا.'], shots: [{ clip: 'feed', from: 0.2, at: 0 }, { clip: 'group', from: 0.3, at: 2.4, pace: 1.25 }], note: 'الأسماء والأرقام في الشاشات للعرض' }),
  beat({ from: 99.6, ask: 'بيحب التحدي؟', answer: ['تحديات، ونقط، وXP.', 'وترتيب مع صحابه', 'ومع كل الطلبة.'], shots: [{ clip: 'challenges', from: 0.2, at: 0 }, { clip: 'rank', from: 0, at: 2.6 }], note: 'الأسماء والأرقام في الشاشات للعرض' }),
  beat({ from: 105.2, ask: 'ستريكس وسوشيال؟', answer: ['برضو موجود.', 'يذاكر، ويشارك،', 'وصحابه يشوفوا.'], shots: [{ clip: 'profile', from: 0.3, at: 0 }, { clip: 'post', from: 0.5, at: 2.7, pace: 1.4 }], note: 'الأسماء والأرقام في الشاشات للعرض' }),
  {
    // Four windows, one place
    from: 110.6,
    draw: (t) => {
      night();
      const join = between(t, 2.6, 3.3);
      const items: [Clip, number, string][] = [['study', 1, 'مذاكرة.'], ['games', 2, 'لعب.'], ['group', 4, 'صحابه.'], ['feed', 0.5, 'سوشيال.']];
      items.forEach(([clip, from, name], index) => {
        const at = index * 0.55;
        const pop = between(t, at, at + 0.35);
        const right = index % 2 === 0;
        const gap = mix(60, 14, join);
        const width = 700;
        const height = 394;
        const x = right ? 960 + gap / 2 : 960 - gap / 2 - width;
        const y = index < 2 ? 40 + (1 - join) * 0 : 40 + height + gap;
        c.save();
        c.translate(x + width / 2, y + height / 2);
        c.scale(0.8 + pop * 0.2, 0.8 + pop * 0.2);
        c.translate(-x - width / 2, -y - height / 2);
        appWindow(clip, from + t * 0.8, { x, y, width, height }, { bar: 0, alpha: pop });
        if (pop > 0) {
          c.globalAlpha = pop * (0.55 - join * 0.25);
          c.fillStyle = '#0a0b22';
          c.fillRect(x, y, width, height);
          c.globalAlpha = 1;
          words(name, x + width / 2, y + height / 2, t, { size: 100, at, glow: '#0a0b22' });
        }
        c.restore();
      });
      words('كله في *مكان* *واحد.*', 960, 975, t, { size: 84, at: 2.7, pace: 0.12 });
    },
  },
  {
    from: 115.6,
    draw: (t) => {
      if (t < 4.2) {
        night();
        octopus({ ...LOOKS.lock, camZ: 9.6, y: 0.86, turn: Math.sin(t * 0.8) * 0.15 }, 115.6 + t, false);
        drawLogo('light', 960, 730, 520, between(t, 0, 0.35));
        words('أول All-in-One\u00a0Platform', 960, 870, t, { size: 74, at: 0.4 });
        words('جمعت كل اللي الطالب محتاجه في مكان واحد.', 960, 970, t, { size: 52, at: 1.1, pace: 0.07, weight: 700 });
        return;
      }
      c.fillStyle = '#05050d';
      c.fillRect(0, 0, WIDTH, HEIGHT);
      words('يعني مفيش *حجج.*', 960, 540, t, { size: 130, at: 4.3, pace: 0.2 });
    },
  },
  {
    from: 121.4,
    draw: (t) => {
      night();
      octopus({ ...LOOKS.lock, shut: between(t, 1.75, 1.9), camZ: mix(10.6, 10, between(t, 0, 4.6)), y: 0.95, turn: Math.sin(t * 0.7) * 0.12 }, t + 5, false);
      words('يا ترى إنت جاهز تـLock\u00a0In؟', 960, 850, t, { size: 82, at: 0, pace: 0.1, out: 1.75 });
      drawLogo('light', 960, 730, 560, between(t, 1.9, 2.2));
      slogan(885, t, 2.1);
      c.fillStyle = `rgba(5,5,13,${between(t, 5.5, 6.1)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
    },
  },
];

function frame(t: number): void {
  let index = SCENES.length - 1;
  while (SCENES[index].from > t) index -= 1;
  const { from, draw } = SCENES[index];
  const own = t - from;
  c.globalAlpha = 1;
  draw(own, 0);
  // Each new scene of facts lands with a short flash.
  if (index >= 4 && index <= 6) {
    c.fillStyle = `rgba(255,140,210,${0.5 * (1 - between(own, 0, 0.22))})`;
    c.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

const ready = Promise.all([
  document.fonts.load("800 60px 'Alexandria Variable'", 'سحبة'),
  document.fonts.load("600 60px 'Alexandria Variable'", 'سحبة'),
  document.fonts.load("800 60px 'Alexandria Variable'", 'A1'),
  document.fonts.load("700 60px 'Chakra Petch'", 'A1'),
  logos.light.decode(),
  logos.dark.decode(),
]).then(() => true);

Object.assign(window, { film: { ready, LENGTH, FPS, shot: async (t: number, quality = 0.93) => {
  frame(t);
  // Draw again until every recorded picture this second needs has arrived.
  while (waiting.size) {
    await Promise.all(waiting);
    waiting.clear();
    frame(t);
  }
  return screen.toDataURL('image/jpeg', quality);
} } });
