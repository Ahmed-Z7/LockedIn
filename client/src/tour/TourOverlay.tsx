import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import sheet from '../landing/octopus-parts.webp';
import still from '../landing/octopus.webp';
import { BODY_WIDTH, Puppet, WORLD } from '../landing/Puppet';
import { place, type Box, type Side } from './place';
import { STEPS } from './steps';
import './tour.css';

/** How far the light reaches around the element. */
const HALO = 10;
/** How long the card waits for its element before it shows without it, in ms. A slow page can still bring the element later. */
const PATIENCE = 1200;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

type Props = { onClose: () => void };

/** The octopus takes the user from page to page and points at what matters on each one. */
export default function TourOverlay({ onClose }: Props) {
  const [location, setLocation] = useLocation();
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [isDrawn, setIsDrawn] = useState(false);
  const step = STEPS[index];
  const isFirst = index === 0;
  const isLast = index === STEPS.length - 1;

  const frameBox = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const current = useRef({ step, since: 0 });
  /** The page the tour is on. Any other page means the user left with the browser's own buttons. */
  const expected = useRef(location);

  const visit = useCallback(
    (path: string) => {
      expected.current = path;
      // Replacing keeps the browser's back button working as if the tour never moved the user.
      if (path !== window.location.pathname) setLocation(path, { replace: true });
    },
    [setLocation],
  );
  const go = (to: number) => {
    visit(STEPS[to].path);
    setIndex(to);
  };
  const leave = useCallback(
    (path: string) => {
      visit(path);
      onClose();
    },
    [visit, onClose],
  );

  // A replay can start on any page.
  useEffect(() => visit(STEPS[0].path), [visit]);

  useEffect(() => {
    if (location !== expected.current) onClose();
  }, [location, onClose]);

  useEffect(() => {
    current.current = { step, since: performance.now() };
    next.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const root = document.getElementById('root');
    const before = document.activeElement as HTMLElement | null;
    root?.setAttribute('inert', '');
    // Other pop-ups wait while this is set.
    document.body.dataset.tour = 'on';
    next.current?.focus({ preventScroll: true });
    return () => {
      root?.removeAttribute('inert');
      delete document.body.dataset.tour;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape') leave('/dashboard');
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [leave]);

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let puppet: Puppet | null = null;
    let isGone = false;
    let frame = 0;
    let before = performance.now();
    let time = 0;
    let drawnWidth = 0;
    let shownStep = '';
    let scrolledStep = '';
    let side: Side | null = null;
    let glow: Box | null = null;
    let [cardX, cardY] = [NaN, NaN];
    let [x, y, width] = [NaN, NaN, 0];
    let [vx, vy, tilt, reach, gazeX, gazeY] = [0, 0, 0, 0, 0, 0];

    const image = new Image();
    image.src = sheet;
    image
      .decode()
      .then(() => {
        if (isGone) return;
        puppet = new Puppet(canvas.current!, image);
        drawnWidth = 0;
        setIsDrawn(true);
      })
      // Without WebGL the still picture stays.
      .catch(() => undefined);

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const delta = Math.min(0.04, (now - before) / 1000);
      before = now;
      time += delta;
      const { step: active, since } = current.current;
      const [viewWidth, viewHeight] = [frameBox.current!.clientWidth, frameBox.current!.clientHeight];
      const element = active.target ? document.querySelector<HTMLElement>(`[data-tour="${active.target}"]`) : null;
      const rect = element?.getBoundingClientRect();
      const isFound = !!rect && rect.width > 0;
      // A long list is shown from its start, so there is room left for the card.
      const tall = isFound ? Math.min(rect.height, viewHeight * 0.5) : 0;
      const isReady = !active.target || isFound || now - since > PATIENCE;

      if (shownStep !== active.id) {
        shownStep = active.id;
        side = null;
        if (!active.target) window.scrollTo({ top: 0 });
      }
      if (isFound && scrolledStep !== active.id) {
        scrolledStep = active.id;
        // On a phone the card takes the lower half, so the element goes above it.
        const middle = viewHeight * (viewWidth < 700 ? 0.3 : 0.42);
        const top = Math.max(90, middle - tall / 2);
        window.scrollBy({ top: rect.top - top, behavior: calm ? 'auto' : 'smooth' });
      }

      const target: Box | null = isFound
        ? { left: rect.left - HALO, top: rect.top - HALO, width: rect.width + HALO * 2, height: tall + HALO * 2 }
        : null;
      const spot = place({
        target,
        card: { width: card.current!.offsetWidth, height: card.current!.offsetHeight },
        view: { width: viewWidth, height: viewHeight },
        side,
      });
      side = target ? spot.side : null;

      const ease = (speed: number) => (calm ? 1 : Math.min(1, delta * speed));
      // Without an element the light closes in the middle, so the whole page is dimmed.
      const goal = target ?? { left: viewWidth / 2, top: viewHeight / 2, width: 0, height: 0 };
      const isOpening = !glow || (glow.width < 1 && target);
      const from: Box = isOpening ? { left: goal.left + goal.width / 2, top: goal.top + goal.height / 2, width: 1, height: 1 } : glow!;
      const blend = (key: keyof Box) => from[key] + (goal[key] - from[key]) * ease(9);
      glow = { left: blend('left'), top: blend('top'), width: blend('width'), height: blend('height') };
      const lit = light.current!.style;
      lit.transform = `translate(${glow.left}px, ${glow.top}px)`;
      lit.width = `${glow.width}px`;
      lit.height = `${glow.height}px`;
      lit.setProperty('--ring', target ? '1' : '0');

      if (Number.isNaN(cardX)) [cardX, cardY] = [spot.card.x, spot.card.y];
      cardX += (spot.card.x - cardX) * ease(10);
      cardY += (spot.card.y - cardY) * ease(10);
      card.current!.style.transform = `translate(${Math.round(cardX)}px, ${Math.round(cardY)}px)`;
      card.current!.style.opacity = isReady ? '1' : '0';

      const home = spot.octopus;
      if (Number.isNaN(x)) [x, y, width] = [home.x, calm ? home.y : viewHeight + home.width, home.width];
      if (calm) {
        [x, y, width] = [home.x, home.y, home.width];
      } else {
        const goalX = home.x + Math.sin(time * 0.7) * home.width * 0.03;
        const goalY = home.y + Math.sin(time * 1.3) * home.width * 0.03;
        vx += ((goalX - x) * 17 - vx * 7) * delta;
        vy += ((goalY - y) * 17 - vy * 7) * delta;
        x += vx * delta;
        y += vy * delta;
        width += (home.width - width) * ease(5);
      }
      const isSettled = Math.hypot(home.x - x, home.y - y) < home.width * 0.45;
      const isPointing = !!target && isSettled;
      // It points at the nearest part of the element, not at its middle, which can be far away.
      const nearest = target
        ? [
            Math.max(target.left + Math.min(40, target.width / 2), Math.min(x, target.left + target.width - Math.min(40, target.width / 2))),
            Math.max(target.top, Math.min(y, target.top + target.height)),
          ]
        : [x, y];
      const [aimX, aimY] = [nearest[0] - x, nearest[1] - y];
      reach += ((isPointing ? 1 : 0) - reach) * ease(5);
      const [speedX, speedY] = [vx / width, vy / width];
      tilt += (clamp(speedX * 0.2, 0.5) - tilt) * ease(7);
      const [lookX, lookY] = isPointing ? [aimX, aimY] : isSettled ? [0, 0] : [vx, vy];
      gazeX += (clamp(lookX / 160, 1) - gazeX) * ease(8);
      gazeY += (clamp(lookY / 160, 1) - gazeY) * ease(8);

      water.current!.style.transform = `translate(${x}px, ${y}px)`;
      water.current!.style.setProperty('--size', `${width}px`);
      if (!puppet) return;
      // The canvas is redrawn at its real size only when the octopus grows, so it never looks blurred.
      if (home.width > drawnWidth) {
        drawnWidth = home.width;
        canvas.current!.style.width = `${(drawnWidth * WORLD.width) / BODY_WIDTH}px`;
        puppet.resize(canvas.current!.clientWidth);
      }
      const scale = width / drawnWidth;
      canvas.current!.style.transform = `translate(-50%, -50%) scale(${scale})`;
      puppet.draw({
        time: calm ? 1 : time,
        velocity: calm ? [0, 0] : [speedX, speedY],
        // An arm hangs from the side it is on, so a target straight above still needs a side.
        target: target ? [(aimX || 1) / scale, aimY / scale] : null,
        reach,
        gaze: [gazeX, gazeY],
        open: calm ? 1 : 1 - Math.max(0, 1 - Math.abs((time % 4.1) - 0.1) / 0.1),
        tilt,
      });
    };
    frame = requestAnimationFrame(loop);

    return () => {
      isGone = true;
      cancelAnimationFrame(frame);
      puppet?.dispose();
    };
  }, []);

  const words = (part: string) => t(`tour.${step.id}.${part}`);

  return createPortal(
    <div ref={frameBox} className="tour">
      <div ref={light} className="tour-light" />
      <div ref={water} className={`tour-water ${isDrawn ? 'is-drawn' : ''}`} aria-hidden="true">
        <canvas ref={canvas} />
        <img src={still} alt="" />
      </div>
      <div ref={card} className="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
        <div className="tour-inner">
          <div key={step.id} className="tour-words" aria-live="polite">
            <h2 id="tour-title" dir="auto">
              {words('title')}
            </h2>
            <p id="tour-text" dir="auto">
              {words('text')}
            </p>
          </div>
          <div className="tour-foot">
            {isFirst ? (
              <button type="button" className="tour-quiet" onClick={() => leave('/dashboard')}>
                {t('tour.skip')}
              </button>
            ) : (
              <button type="button" className="tour-quiet" onClick={() => go(index - 1)}>
                {t('tour.back')}
              </button>
            )}
            {!isFirst && (
              <span className="tour-count" dir="ltr">
                {index} / {STEPS.length - 1}
              </span>
            )}
            <button ref={next} type="button" className="tour-next" onClick={() => (isLast ? leave('/start-learning') : go(index + 1))}>
              {t(isFirst ? 'tour.begin' : isLast ? 'tour.finish' : 'tour.next')}
            </button>
          </div>
        </div>
        {!isFirst && (
          <button type="button" className="tour-close" aria-label={t('tour.close')} title={t('tour.close')} onClick={() => leave('/dashboard')}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
