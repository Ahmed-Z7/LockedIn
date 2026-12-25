import { useEffect, useRef } from 'react';
import image from './octopus-parts.webp';
import { BODY_WIDTH, Puppet, WORLD } from './Puppet';

export type Tip = { target: string; text: string };
export type Pointing = { perch: string; index: number } | null;

type Props = {
  /** What to point at from each perch. `target` is the id of an element. */
  tips: Record<string, Tip[]>;
  /** Changes when the octopus should jump. */
  cheer: boolean;
  onPoint: (pointing: Pointing) => void;
  onReady: () => void;
};

const POINT_AFTER = 0.5;
const POINT_FOR = 4.6;
const REST_FOR = 1.1;
const HOP_FOR = 0.7;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** The octopus that swims down the page with the reader. It stops at every perch and points at what can be pressed there. */
export default function Octopus({ tips, cheer, onPoint, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ tips, onPoint, onReady });
  latest.current = { tips, onPoint, onReady };
  const hop = useRef<() => void>(() => undefined);

  useEffect(() => {
    const element = canvas.current!;
    const page = element.closest<HTMLElement>('.lp')!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const perches = Array.from(page.querySelectorAll<HTMLElement>('[data-perch]'));
    let puppet: Puppet | null = null;
    let frame = 0;
    let before = 0;
    let time = 0;
    let perch: HTMLElement | null = null;
    let widest = 0;
    let [x, y, width] = [0, 0, 0];
    let [vx, vy] = [0, 0];
    let [tilt, reach, gazeX, gazeY] = [0, 0, 0, 0];
    let index = 0;
    /** Seconds since it settled at this perch, or since the last tip ended. */
    let waited = 0;
    let shown = '';
    let hopped = -9;
    let mouse: { x: number; y: number; at: number } | null = null;

    const show = (pointing: Pointing) => {
      const name = pointing ? `${pointing.perch}/${pointing.index}` : '';
      if (name === shown) return;
      shown = name;
      latest.current.onPoint(pointing);
    };

    const measure = () => {
      widest = Math.max(...perches.map(({ clientWidth }) => clientWidth));
      element.style.width = `${(widest * WORLD.width) / BODY_WIDTH}px`;
      puppet?.resize(element.clientWidth);
    };

    /** The perch closest to the middle of the window. It keeps the current one unless another is clearly closer. */
    const pickPerch = () => {
      const distance = (item: HTMLElement) => {
        const box = item.getBoundingClientRect();
        return Math.abs(box.top + box.height / 2 - window.innerHeight * 0.48) - (item === perch ? 90 : 0);
      };
      return perches.reduce((best, item) => (distance(item) < distance(best) ? item : best));
    };

    const step = (delta: number) => {
      if (!puppet) return;
      time += delta;
      const frameBox = page.getBoundingClientRect();
      const next = pickPerch();
      if (next !== perch) {
        const isFirst = !perch;
        perch = next;
        index = 0;
        waited = 0;
        if (isFirst || calm) {
          const box = next.getBoundingClientRect();
          [x, y, width] = [box.left - frameBox.left + box.width / 2, box.top - frameBox.top + box.height / 2, box.width];
        }
      }
      const name = next.dataset.perch!;
      const list = latest.current.tips[name] ?? [];
      const tip = list[index % Math.max(1, list.length)];
      const target = tip ? document.getElementById(tip.target)?.getBoundingClientRect() : undefined;
      const isInView = !!target && target.width > 0 && target.bottom > 70 && target.top < window.innerHeight - 8;

      const home = next.getBoundingClientRect();
      const [homeX, homeY] = [home.left - frameBox.left + home.width / 2, home.top - frameBox.top + home.height / 2];
      const isPointing = isInView && waited > POINT_AFTER && waited < POINT_AFTER + POINT_FOR;
      const [aimX, aimY] = target ? [target.left + target.width / 2 - frameBox.left - x, target.top + target.height / 2 - frameBox.top - y] : [0, 0];

      if (calm) {
        [x, y, width, reach] = [homeX, homeY, home.width, isInView ? 1 : 0];
        show(isInView ? { perch: name, index: 0 } : null);
      } else {
        // It drifts around its perch, and leans towards whatever it is pointing at.
        const lean = isPointing ? 0.07 : 0;
        const length = Math.hypot(aimX, aimY) || 1;
        const goalX = homeX + Math.sin(time * 0.7) * home.width * 0.03 + (aimX / length) * home.width * lean;
        const goalY = homeY + Math.sin(time * 1.3) * home.width * 0.025 + (aimY / length) * home.width * lean;
        vx += ((goalX - x) * 15 - vx * 6.6) * delta;
        vy += ((goalY - y) * 15 - vy * 6.6) * delta;
        x += vx * delta;
        y += vy * delta;
        width += (home.width - width) * Math.min(1, delta * 4);

        const isSettled = Math.hypot(goalX - x, goalY - y) < home.width * 0.4;
        if (isSettled) waited += delta;
        if (waited > POINT_AFTER && !isInView && list.length > 1) index++;
        if (waited > POINT_AFTER + POINT_FOR + REST_FOR) {
          waited = 0;
          index++;
          if (index % 2) hopped = time;
        }
        show(isPointing ? { perch: name, index: index % list.length } : null);
        reach += ((isPointing ? 1 : 0) - reach) * Math.min(1, delta * 5);
      }

      const air = (time - hopped) / HOP_FOR;
      const isInAir = air > 0 && air < 1;
      const lift = isInAir ? Math.sin(air * Math.PI) * width * 0.2 : 0;
      const [speedX, speedY] = [vx / width, vy / width - (isInAir ? Math.cos(air * Math.PI) * 1.5 : 0)];
      tilt += (clamp(speedX * 0.2, 0.5) - tilt) * Math.min(1, delta * 7);

      // It looks at the mouse while it moves, and otherwise at what it points to.
      const isWatching = mouse && time - mouse.at < 1.6 && !isPointing;
      const [lookX, lookY] = isWatching && mouse ? [mouse.x - frameBox.left - x, mouse.y - frameBox.top - y] : isPointing || calm ? [aimX, aimY] : [speedX * width, speedY * width];
      const follow = calm ? 1 : Math.min(1, delta * 8);
      gazeX += (clamp(lookX / 260, 1) - gazeX) * follow;
      gazeY += (clamp(lookY / 260, 1) - gazeY) * follow;
      const blink = calm ? 0 : Math.max(0, 1 - Math.abs((time % 4.1) - 0.1) / 0.1);

      const scale = width / widest;
      element.style.transform = `translate(${x}px, ${y - lift}px) translate(-50%, -50%) scale(${scale})`;
      puppet.draw({
        time: calm ? 1 : time,
        velocity: [speedX, speedY],
        target: [aimX / scale, aimY / scale],
        reach,
        gaze: [gazeX, gazeY],
        open: 1 - blink,
        tilt,
      });
    };

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      step(Math.min(0.04, (now - before) / 1000));
      before = now;
    };
    const still = () => step(0);
    const refresh = () => {
      measure();
      if (calm) still();
    };
    const watch = (event: PointerEvent) => {
      mouse = { x: event.clientX, y: event.clientY, at: time };
    };
    const press = (event: PointerEvent) => {
      if ((event.target as Element).closest('a, button')) return;
      const box = page.getBoundingClientRect();
      if (Math.hypot(event.clientX - box.left - x, event.clientY - box.top - y) < width * 0.38) hopped = time;
    };
    hop.current = () => {
      hopped = time;
    };

    const sheet = new Image();
    sheet.src = image;
    let isGone = false;
    void sheet
      .decode()
      .then(() => {
        if (isGone) return;
        puppet = new Puppet(element, sheet);
        measure();
        latest.current.onReady();
        window.addEventListener('resize', refresh);
        if (calm) {
          window.addEventListener('scroll', still, { passive: true });
          still();
          return;
        }
        window.addEventListener('pointermove', watch, { passive: true });
        window.addEventListener('pointerdown', press);
        before = performance.now();
        frame = requestAnimationFrame(loop);
      })
      // Without WebGL the still picture on the first screen stays.
      .catch(() => undefined);

    return () => {
      isGone = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('scroll', still);
      window.removeEventListener('pointermove', watch);
      window.removeEventListener('pointerdown', press);
      puppet?.dispose();
    };
  }, []);

  useEffect(() => {
    if (cheer) hop.current();
  }, [cheer]);

  return (
    <div className="lp-water" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
