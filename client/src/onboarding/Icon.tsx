import { useEffect, useRef } from 'react';
import { drawIcon, type IconName } from './paint';

/** The brand icons, the same ones the octopus holds. */
export default function Icon({ name, size = 24, color = '#fff' }: { name: IconName; size?: number; color?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, size * 3, size * 3);
    drawIcon(context, name, size * 1.5, size * 1.5, size * 3, color);
  }, [name, size, color]);
  return <canvas ref={canvas} width={size * 3} height={size * 3} style={{ width: size, height: size, flex: 'none' }} aria-hidden="true" />;
}
