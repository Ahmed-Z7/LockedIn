import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import type { OctopusStage } from '../onboarding/OctopusStage';
import still from './octopus.webp';

/** The live 3D octopus. A still picture holds its place until it is ready, and stays where 3D is not available. */
export default function Octopus({ isLocked, label }: { isLocked: boolean; label: string }) {
  const { theme } = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<OctopusStage | null>(null);

  useEffect(() => {
    let scene: OctopusStage | null = null;
    let isGone = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const follow = (event: globalThis.PointerEvent) => scene?.watch(event.clientX, event.clientY);

    // Draws only while it is on screen.
    const sight = new IntersectionObserver(([entry]) => {
      if (!scene) return;
      scene.stop();
      if (entry.isIntersecting) scene.start();
    });

    void import('../onboarding/OctopusStage')
      .then(({ OctopusStage: Stage, LOOKS }) => {
        if (isGone || !canvas.current) return;
        scene = new Stage(canvas.current, calm);
        Object.assign(scene.look, LOOKS.home);
        scene.setPhase('home');
        scene.stop();
        sight.observe(canvas.current);
        window.addEventListener('resize', scene.resize);
        window.addEventListener('pointermove', follow);
        setStage(scene);
      })
      .catch(() => undefined);

    return () => {
      isGone = true;
      sight.disconnect();
      window.removeEventListener('pointermove', follow);
      if (scene) window.removeEventListener('resize', scene.resize);
      scene?.dispose();
    };
  }, []);

  useEffect(() => stage?.setLight(theme === 'light'), [stage, theme]);
  useEffect(() => stage?.setPhase(isLocked ? 'homeLocked' : 'home'), [stage, isLocked]);

  const grab = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    stage?.grab(event.clientX, event.clientY);
  };

  return (
    <div className={`lp-octopus ${stage ? 'is-live' : ''}`} role="img" aria-label={label}>
      <img src={still} alt="" />
      <canvas ref={canvas} onPointerDown={grab} onPointerUp={() => stage?.release()} onPointerCancel={() => stage?.release()} />
    </div>
  );
}
