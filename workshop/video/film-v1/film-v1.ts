import '@fontsource-variable/alexandria';
import '@fontsource/chakra-petch/latin-700.css';
import { FEATURES } from '../src/experience/features';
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
export const LENGTH = 66.8;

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

const SHOWCASE = { x: -2.12, y: -0.28, scale: 0.84 };
/** The largest size, up to `size`, at which the text fits in `room`. */
const fit = (text: string, size: number, room: number) => {
  c.font = `800 ${size}px 'Alexandria Variable', sans-serif`;
  return Math.min(size, (size * room) / c.measureText(text).width);
};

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
    from: 21.2,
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
    from: 26,
    draw: (t) => {
      night();
      STAT_PAINTERS.egypt(c, WIDTH, HEIGHT, t * 1.25 + 0.3);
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
    from: 30.6,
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
    from: 34.8,
    draw: (t) => {
      c.fillStyle = '#05050d';
      c.fillRect(0, 0, WIDTH, HEIGHT);
      words('المشكلة مش في ذكاءك.', 960, 450, t, { size: 96, at: 0.3, pace: 0.13, out: 3 });
      // Two eyes open in the dark before the rest of it arrives
      if (t > 3.1) octopus({ ...LOOKS.form, camZ: 8.2, gather: 0, dust: 0, floor: 0, body: 0.02, eyes: between(t, 3.15, 3.8), turn: 0.35 }, t - 4, false);
      words('المشكلة في *انتباهك.*', 960, 620, t, { size: 96, at: 1.4, pace: 0.13, out: 3 });
    },
  },
  {
    // Dust becomes the octopus, and the lock shuts
    from: 38.8,
    draw: (t) => {
      night();
      c.fillStyle = `rgba(5,5,13,${1 - between(t, 0, 1.4)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      const body = between(t, 1.7, 2.9);
      const lock = between(t, 3.6, 4.3);
      const look = blend({ ...LOOKS.form, camZ: 8.2 }, { ...LOOKS.lock, camZ: 7.6 }, lock);
      Object.assign(look, {
        gather: between(t, 0, 2.1),
        dust: 1 - between(t, 2.4, 3.2),
        body: Math.max(0.02, body),
        eyes: 1,
        floor: between(t, 0.6, 2.4),
        padlock: lock,
        shut: between(t, 4.4, 4.55),
        turn: (1 - between(t, 0, 2.6)) * 0.35,
      });
      octopus(look, t, false);
      const flash = between(t, 4.45, 4.55) * (1 - between(t, 4.55, 5));
      c.fillStyle = `rgba(150,120,255,${flash * 0.55})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
      words('اللي سرق انتباهك له ألف إيد. إحنا جبنالك *تمانية.*', 960, 940, t, { size: 60, at: 0.9, pace: 0.08, out: 4.05 });
      drawLogo('light', 960, 935, mix(560, 520, between(t, 4.5, 5)), between(t, 4.5, 4.8));
    },
  },
  {
    // Six arms, six jobs, now in the light
    from: 45.2,
    draw: (t) => {
      day();
      const place = Math.min(FEATURES.length - 1, Math.max(0, Math.floor((t - 0.5) / 1.85)));
      const own = t - 0.5 - place * 1.85;
      octopus({ ...LOOKS.solution, ...SHOWCASE, camZ: 9, turn: Math.sin(t * 0.5) * 0.1 }, t, true);
      const feature = FEATURES[place];
      const pop = between(own, 0, 0.3);
      c.save();
      c.translate(1675, 345);
      c.scale(0.7 + pop * 0.3, 0.7 + pop * 0.3);
      c.fillStyle = '#6d3bf0';
      c.beginPath();
      for (const [x, y] of [[-55, -75], [75, -75], [75, 55], [55, 75], [-75, 75], [-75, -55]]) c.lineTo(x, y);
      c.fill();
      drawIcon(c, feature.icon, 0, 0, 92);
      c.restore();
      words(feature.name, 1750, 510, own, { size: fit(feature.name, 88, 730), align: 'right', color: '#1d2052', pace: 0.05 });
      feature.parts.filter((part) => !feature.name.includes(part)).slice(0, 3).forEach((part, index) => {
        const y = 625 + index * 76;
        const at = 0.18 + index * 0.1;
        c.globalAlpha = between(own, at, at + 0.3);
        c.fillStyle = '#8a4fe0';
        c.fillRect(1734, y - 8, 16, 16);
        c.globalAlpha = 1;
        words(part, 1712, y, own, { size: 46, align: 'right', color: '#4c2bc4', at, pace: 0.03, weight: 600 });
      });
      FEATURES.forEach((_, index) => {
        c.fillStyle = index <= place ? '#6d3bf0' : 'rgba(80,70,170,0.22)';
        c.fillRect(1750 - (index + 1) * 98, 880, 84, 9);
      });
      drawLogo('dark', 1610, 118, 270);
    },
  },
  {
    // The same desk, the same hour, without the phone
    from: 57,
    draw: (t) => {
      c.save();
      c.translate(960, 540);
      c.scale(1.04 - t * 0.006, 1.04 - t * 0.006);
      c.translate(-960, -540);
      desk(t + 20, { lost: 0, buzz: 0, focus: 1 });
      c.restore();
      const left = Math.max(0, 25 * 60 * (1 - between(t, 0.4, 2.9)));
      digits(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, 455, 490, 170, '#fff', CYAN);
      words('جلسة تركيز', 455, 372, t, { size: 42, at: 0.2, color: '#b7e8ff', weight: 600 });
      const done = between(t, 2.9, 3.2);
      c.globalAlpha = done;
      digits('+80 XP', 455, 625, 92 + (1 - done) * 40, CYAN, CYAN);
      c.globalAlpha = 1;
      shade(990, 230, 0.85);
      words('نفس المكتب، نفس الساعة. بس المرة دي مقفول على التركيز.', 960, 984, t, { size: 58, at: 0.4, pace: 0.07 });
    },
  },
  {
    from: 61.8,
    draw: (t) => {
      night();
      octopus({ ...LOOKS.lock, camZ: mix(10.6, 10, between(t, 0, 5)), y: 0.95, turn: Math.sin(t * 0.7) * 0.12 }, t + 5, false);
      drawLogo('light', 960, 735, 600, between(t, 0.2, 0.7));
      words('رجّع تركيزك.', 960, 895, t, { size: 66, at: 0.7 });
      c.globalAlpha = between(t, 1.2, 1.8);
      digits('Stay locked in. Build your future.', 960, 985, 42, '#cfcdf6');
      c.globalAlpha = 1;
      c.fillStyle = `rgba(5,5,13,${between(t, 4.3, 5)})`;
      c.fillRect(0, 0, WIDTH, HEIGHT);
    },
  },
];

let panelsAt = -1;

function frame(t: number): void {
  let index = SCENES.length - 1;
  while (SCENES[index].from > t) index -= 1;
  const { from, draw } = SCENES[index];
  const own = t - from;
  c.globalAlpha = 1;
  if (index === 9) {
    // Panels grow a little on every frame, so a piece that starts here first replays the frames before it.
    const now = Math.round(own * FPS);
    for (let past = panelsAt < 0 || now < panelsAt ? 0 : now; past < now; past += 1) {
      stage.pick(Math.min(5, Math.max(0, Math.floor((past / FPS - 0.5) / 1.85))));
      Object.assign(stage.look, LOOKS.solution, SHOWCASE);
      inside.movePanels(past / FPS);
    }
    panelsAt = now;
    stage.pick(Math.min(5, Math.max(0, Math.floor((own - 0.5) / 1.85))));
  }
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

Object.assign(window, { film: { ready, LENGTH, FPS, shot: (t: number, quality = 0.93) => (frame(t), screen.toDataURL('image/jpeg', quality)) } });
