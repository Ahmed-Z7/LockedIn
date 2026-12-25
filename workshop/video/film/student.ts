import { CYAN, ease, NOISE } from '../src/experience/paint';

type Mood = {
  /** 0 = reading, 1 = pulled in by the phone. */
  lost: number;
  /** The phone buzzes and shows a message. */
  buzz: number;
  /** Study light around the book. */
  focus: number;
};

/** Where the phone lies on the desk, so the camera can dive into it. Fractions of the frame. */
export const PHONE = { x: 0.688, y: 0.745 };

const blob = (context: CanvasRenderingContext2D, path: string, fill: string | CanvasGradient) => {
  context.fillStyle = fill;
  context.fill(new Path2D(path));
};

/** A student at a desk at night, drawn in a 1920 x 1080 space. */
export function drawStudent(context: CanvasRenderingContext2D, time: number, { lost, buzz, focus }: Mood): void {
  const fade = (x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => {
    const gradient = context.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((color, index) => gradient.addColorStop(index / (stops.length - 1), color));
    return gradient;
  };
  const glow = (x: number, y: number, radius: number, color: string, alpha: number) => {
    if (alpha <= 0) return;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = alpha;
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    context.restore();
  };

  // The room
  context.fillStyle = fade(0, 0, 0, 1080, '#12123c', '#1d1957', '#141238');
  context.fillRect(0, 0, 1920, 1080);

  // Window with a night sky
  context.save();
  context.beginPath();
  context.roundRect(1240, 110, 430, 470, 14);
  context.fillStyle = fade(1240, 110, 1240, 580, '#0a1038', '#2a2f86');
  context.fill();
  context.clip();
  for (let i = 0; i < 46; i++) {
    context.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(time * 0.8 + i * 1.7));
    context.fillStyle = '#dfe6ff';
    context.fillRect(1240 + ((i * 97) % 430), 110 + ((i * 61) % 330), 3, 3);
  }
  context.globalAlpha = 1;
  context.fillStyle = '#e8e6ff';
  context.beginPath();
  context.arc(1540, 215, 46, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#121a50';
  context.beginPath();
  context.arc(1520, 203, 42, 0, Math.PI * 2);
  context.fill();
  for (let i = 0; i < 9; i++) {
    const tall = 70 + ((i * 53) % 110);
    context.fillStyle = '#0c0f33';
    context.fillRect(1240 + i * 50, 580 - tall, 46, tall);
    context.fillStyle = '#8f8bff';
    for (let j = 0; j < 4; j++) if ((i * 7 + j * 5) % 3) context.fillRect(1250 + i * 50 + (j % 2) * 16, 594 - tall + Math.floor(j / 2) * 24, 8, 11);
  }
  context.restore();
  context.strokeStyle = '#3b3790';
  context.lineWidth = 12;
  context.strokeRect(1240, 110, 430, 470);
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(1455, 110);
  context.lineTo(1455, 580);
  context.stroke();

  // Shelf with books
  context.fillStyle = '#39348c';
  context.fillRect(220, 392, 470, 16);
  const books = ['#5053bf', '#7566dc', '#2f8fd8', '#9945ce', '#6059d2', '#3f5ad6', '#8a5cf0', '#2c74c8'];
  let left = 250;
  books.forEach((color, index) => {
    const wide = 32 + ((index * 13) % 22);
    const tall = 130 + ((index * 37) % 62);
    context.fillStyle = color;
    context.fillRect(left, 392 - tall, wide, tall);
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.fillRect(left + 6, 392 - tall + 18, wide - 12, 5);
    left += wide + 5;
  });

  const face = lost > 0.5 ? NOISE : CYAN;
  glow(960, 620, 620, focus > 0.5 ? '#5a3cff' : '#2f3fb8', 0.55 + focus * 0.3);

  // The student
  const breath = Math.sin(time * 1.6) * 3;
  const slump = lost * 26;
  context.save();
  context.translate(960, 640 + breath + slump);
  // Chair
  context.fillStyle = '#211d5e';
  context.beginPath();
  context.roundRect(-190, -120, 380, 420, 60);
  context.fill();
  // Hoodie
  blob(context, 'M-255 300C-262 120-215 10-95-22L95-22C215 10 262 120 255 300Z', fade(-250, 0, 250, 0, '#4a3fd0', '#6d52ee', '#8a4fe0'));
  blob(context, 'M-112-20C-70 46 70 46 112-20L74-50H-74Z', '#3a2ba8');
  blob(context, 'M-34 40l-6 92h9l7-90zM30 40l6 92h-9l-7-90z', '#d9d2ff');
  // Neck and head, looking down at the book or across to the phone
  context.translate(lost * 34, lost * 16);
  context.rotate(0.02 + lost * 0.15);
  blob(context, 'M-42-96H42V-6C22 22-22 22-42-6Z', '#b98f9f');
  context.fillStyle = fade(-90, -220, 90, -80, '#e6bfc6', '#cfa0b4');
  context.beginPath();
  context.ellipse(0, -160, 90, 108, 0, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.arc(-92, -150, 19, 0, Math.PI * 2);
  context.arc(92, -150, 19, 0, Math.PI * 2);
  context.fill();
  // Hair
  blob(context, 'M-102-152C-120-262-62-304 6-300C84-298 120-240 102-150C94-190 78-214 52-224C14-204-48-206-74-222C-92-206-98-180-102-152Z', '#17123f');
  blob(context, 'M-60-286C-30-320 60-324 92-268C60-292-10-300-60-286Z', '#3b2c9c');
  // Eyes: lids down while reading, wide open at the phone
  const blink = time % 3.7 < 0.12 ? 0.1 : 1;
  for (const side of [-1, 1]) {
    context.fillStyle = '#fff';
    context.beginPath();
    context.ellipse(side * 36, -146, 16, (6 + lost * 9) * blink, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = lost > 0.5 ? '#ff3fa8' : '#241a63';
    context.beginPath();
    context.arc(side * 36 + lost * 5, -143, 6.5 * blink, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#17123f';
    context.lineWidth = 7;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(side * 54, -172 + lost * 2);
    context.lineTo(side * 20, -176 - lost * 6);
    context.stroke();
  }
  context.strokeStyle = '#8c4f6d';
  context.lineWidth = 6;
  context.beginPath();
  if (focus > 0.5) context.arc(0, -112, 22, 0.35, Math.PI - 0.35);
  else if (lost > 0.5) context.ellipse(0, -96, 9, 6, 0, 0, Math.PI * 2);
  else {
    context.moveTo(-15, -98);
    context.lineTo(15, -98);
  }
  context.stroke();
  context.restore();

  // Desk
  context.fillStyle = fade(0, 760, 0, 1080, '#4238a4', '#241d66');
  context.fillRect(0, 780, 1920, 300);
  context.fillStyle = '#6c5fe0';
  context.fillRect(0, 780, 1920, 7);

  // Open book
  glow(880, 830, 420, '#7d7bff', 0.35 + focus * 0.5);
  blob(context, 'M640 890C720 852 810 856 880 884V800C810 776 730 776 668 806Z', '#e9e6ff');
  blob(context, 'M1120 890C1040 852 950 856 880 884V800C950 776 1030 776 1092 806Z', '#d3cdfb');
  context.strokeStyle = '#8f88d6';
  context.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    context.beginPath();
    context.moveTo(684 - i * 5, 818 + i * 15);
    context.quadraticCurveTo(780, 796 + i * 15, 862, 814 + i * 15);
    context.moveTo(1076 + i * 5, 818 + i * 15);
    context.quadraticCurveTo(980, 796 + i * 15, 898, 814 + i * 15);
    context.stroke();
  }
  // Arms on the desk. The right one goes for the phone.
  const reach = lost * 170;
  context.lineCap = 'round';
  context.lineWidth = 74;
  context.strokeStyle = '#5546dc';
  context.beginPath();
  context.moveTo(752, 770);
  context.quadraticCurveTo(650, 850, 704, 892);
  context.stroke();
  context.strokeStyle = '#7c4fe2';
  context.beginPath();
  context.moveTo(1170, 770 + slump * 0.4);
  context.quadraticCurveTo(1250 + reach * 0.2, 850, 1090 + reach, 872 - lost * 40);
  context.stroke();
  context.fillStyle = '#e0b6c0';
  context.beginPath();
  context.arc(742, 902, 32, 0, Math.PI * 2);
  context.arc(1066 + reach * 1.12, 878 - lost * 52, 32, 0, Math.PI * 2);
  context.fill();
  if (lost < 0.3) {
    const write = Math.sin(time * 9) * 5;
    context.strokeStyle = CYAN;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(1052 + write, 862);
    context.lineTo(1014 + write, 836 + Math.cos(time * 9) * 4);
    context.stroke();
  }

  // The phone
  const shake = buzz * Math.sin(time * 70) * 5;
  const px = 1920 * PHONE.x + shake;
  const py = 1080 * PHONE.y;
  if (focus < 0.5) {
    glow(px, py, 420, NOISE, Math.max(buzz * 0.8, lost));
    context.save();
    context.translate(px, py);
    context.fillStyle = '#0b0a24';
    context.strokeStyle = buzz + lost > 0.1 ? '#ff9ed4' : '#6d64d6';
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(-62, -118, 124, 236, 20);
    context.fill();
    context.stroke();
    if (buzz + lost > 0.05) {
      context.globalAlpha = Math.min(1, buzz + lost);
      context.fillStyle = fade(-50, -100, 50, 100, '#ff3fa8', '#7a1bff');
      context.beginPath();
      context.roundRect(-52, -106, 104, 212, 13);
      context.fill();
      context.fillStyle = '#fff';
      context.beginPath();
      context.moveTo(-16, -26);
      context.lineTo(26, 0);
      context.lineTo(-16, 26);
      context.fill();
    }
    context.restore();
  }
  // Light of the screen on the face
  glow(1010, 500 + slump, 300, face, 0.1 + lost * 0.45);
  if (focus > 0.5) {
    for (let i = 0; i < 3; i++) {
      const ring = (time * 0.35 + i / 3) % 1;
      context.globalAlpha = (1 - ring) * 0.5 * ease((focus - 0.5) * 2);
      context.strokeStyle = CYAN;
      context.lineWidth = 4;
      context.beginPath();
      context.ellipse(880, 850, 260 + ring * 420, 60 + ring * 100, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
  }
}
