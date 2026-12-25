import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import type { Mascot } from './Mascot';
import still from './octopus.webp';

/** The live 3D octopus. A still picture holds its place until it is ready, and stays where 3D is not available. */
export default function Octopus({ isLocked, label }: { isLocked: boolean; label: string }) {
  const { theme } = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Mascot | null>(null);

  useEffect(() => {
    let scene: Mascot | null = null;
    let isGone = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const follow = (event: globalThis.PointerEvent) => scene?.watch(event.clientX, event.clientY);

    // Draws only while it is on screen.
    const sight = new IntersectionObserver(([entry]) => {
      if (!scene) return;
      scene.stop();
      if (entry.isIntersecting) scene.start();
    });

    void import('./Mascot')
      .then(({ Mascot: Model }) => {
        if (isGone || !canvas.current) return;
        scene = new Model(canvas.current, calm);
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
  useEffect(() => stage?.setLocked(isLocked), [stage, isLocked]);

  return (
    <div className={`lp-octopus ${stage ? 'is-live' : ''}`} role="img" aria-label={label}>
      <img src={still} alt="" />
      <canvas ref={canvas} onPointerDown={() => stage?.poke()} />
    </div>
  );
}
