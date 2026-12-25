import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";

type MapNote = { title: string; note: string };
export type Mindmap = { title: string; branches: (MapNote & { children: MapNote[] })[] };

const COLORS = ["#a855f7", "#6366f1", "#06b6d4", "#10b981", "#ec4899", "#3b82f6", "#8b5cf6", "#14b8a6"];

const NODE_WIDTH = 200;
const ROW = 58;
const BRANCH_GAP = 22;
const BRANCH_X = 270;
const CHILD_X = 510;
/** Below this width the map is shown as an outline, which reads better on a phone. */
const MIN_CANVAS_WIDTH = 720;

type Placed = MapNote & { id: string; x: number; y: number; color: string; branch?: number; isOpen?: boolean; childCount?: number };

/** Puts half of the branches on each side of the title, with room for the children that are open. */
function layOut(map: Mindmap, closed: Set<number>) {
  const nodes: Placed[] = [];
  const lines: { from: [number, number]; to: [number, number]; color: string }[] = [];
  let tallest = 0;
  for (const side of [1, -1]) {
    const branches = map.branches.map((branch, index) => ({ branch, index })).filter(({ index }) => (index % 2 === 0) === (side === 1));
    const rows = branches.map(({ branch, index }) => (closed.has(index) ? 1 : Math.max(1, branch.children.length)));
    const height = rows.reduce((sum, row) => sum + row * ROW, 0) + BRANCH_GAP * Math.max(0, rows.length - 1);
    tallest = Math.max(tallest, height);
    let top = -height / 2;
    branches.forEach(({ branch, index }, i) => {
      const color = COLORS[index % COLORS.length];
      const y = top + (rows[i] * ROW) / 2;
      const isOpen = !closed.has(index);
      nodes.push({ ...branch, id: `${index}`, x: side * BRANCH_X, y, color, branch: index, isOpen, childCount: branch.children.length });
      lines.push({ from: [side * 90, 0], to: [side * (BRANCH_X - NODE_WIDTH / 2), y], color });
      if (isOpen) {
        branch.children.forEach((child, c) => {
          const childY = top + (c + 0.5) * ROW;
          nodes.push({ ...child, id: `${index}.${c}`, x: side * CHILD_X, y: childY, color });
          lines.push({ from: [side * (BRANCH_X + NODE_WIDTH / 2), y], to: [side * (CHILD_X - NODE_WIDTH / 2), childY], color });
        });
      }
      top += rows[i] * ROW + BRANCH_GAP;
    });
  }
  return { nodes, lines, width: 2 * CHILD_X + NODE_WIDTH + 40, height: tallest + 80 };
}

export function MindmapView({ map, title }: { map: Mindmap; title: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setFrameWidth(entry.contentRect.width));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frame} className="w-full">
      {frameWidth === 0 ? null : frameWidth < MIN_CANVAS_WIDTH
        ? <Outline map={map} title={title} />
        : <Canvas map={map} title={title} frameWidth={frameWidth} />}
    </div>
  );
}

function Outline({ map, title }: { map: Mindmap; title: string }) {
  return (
    <div className="space-y-3">
      <h3 dir="auto" className="p-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-center font-extrabold text-lg wrap-anywhere">{title}</h3>
      {map.branches.map((branch, i) => {
        const color = COLORS[i % COLORS.length];
        return (
          <details key={i} open={i === 0} className="rounded-2xl border border-border bg-card/40 overflow-hidden" style={{ borderInlineStart: `4px solid ${color}` }}>
            <summary dir="auto" className="p-4 font-bold cursor-pointer wrap-anywhere">{branch.title}</summary>
            <div className="px-4 pb-4 space-y-3">
              {branch.note && <p dir="auto" className="text-sm text-foreground/70">{branch.note}</p>}
              {branch.children.map((child, c) => (
                <div key={c} dir="auto" className="ps-3" style={{ borderInlineStart: `2px solid ${color}` }}>
                  <p className="text-sm font-semibold wrap-anywhere">{child.title}</p>
                  {child.note && <p className="text-sm text-foreground/75">{child.note}</p>}
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function Canvas({ map, title, frameWidth }: { map: Mindmap; title: string; frameWidth: number }) {
  const { say } = useLanguage();
  const [closed, setClosed] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  const { nodes, lines, width, height } = useMemo(() => layOut(map, closed), [map, closed]);
  // The whole map fits at zoom 1
  const frameHeight = Math.min(620, Math.max(380, height * (frameWidth / width)));
  const scale = Math.min(frameWidth / width, frameHeight / height, 1.1) * zoom;
  const shown = nodes.find(node => node.id === selected);

  const toggle = (branch: number) => {
    const next = new Set(closed);
    if (!next.delete(branch)) next.add(branch);
    setClosed(next);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const control = "grid place-items-center w-10 h-10 rounded-xl bg-card border border-border hover:border-purple-500/60";
  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-[2rem] border border-border bg-card/30 cursor-grab active:cursor-grabbing touch-none select-none"
        style={{ height: frameHeight }}
        onPointerDown={onPointerDown}
        onPointerMove={e => drag.current && setPan({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}>
          <svg className="absolute overflow-visible pointer-events-none" width="1" height="1" aria-hidden>
            {lines.map(({ from, to, color }, i) => {
              const middle = (from[0] + to[0]) / 2;
              return <path key={i} d={`M ${from[0]} ${from[1]} C ${middle} ${from[1]}, ${middle} ${to[1]}, ${to[0]} ${to[1]}`} stroke={color} strokeWidth="2.5" strokeOpacity="0.55" fill="none" />;
            })}
          </svg>

          <div dir="auto" className="absolute -translate-x-1/2 -translate-y-1/2 w-[210px] p-4 rounded-3xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white text-center font-extrabold text-lg leading-tight shadow-[0_0_30px_rgba(168,85,247,0.4)] wrap-anywhere">
            <span className="line-clamp-4">{title}</span>
          </div>

          {nodes.map(node => (
            <div key={node.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: node.x, top: node.y, width: NODE_WIDTH }}>
              <button
                type="button"
                dir="auto"
                aria-pressed={selected === node.id}
                onClick={() => setSelected(selected === node.id ? null : node.id)}
                className={cn(
                  "w-full h-[48px] px-3 rounded-2xl border-2 bg-card text-center leading-tight transition-shadow hover:shadow-lg",
                  node.branch !== undefined ? "text-[15px] font-bold" : "text-sm font-medium",
                  selected === node.id && "ring-4 ring-purple-500/40"
                )}
                style={{ borderColor: node.color }}
              >
                <span className="line-clamp-2">{node.title}</span>
              </button>
              {!!node.childCount && (
                <button
                  type="button"
                  onClick={() => toggle(node.branch!)}
                  aria-label={`${node.isOpen ? say('Close', 'اقفل') : say('Open', 'افتح')} ${node.title}`}
                  className="absolute top-1/2 -translate-y-1/2 grid place-items-center w-6 h-6 rounded-full text-white text-xs font-bold"
                  style={{ background: node.color, [node.x > 0 ? "right" : "left"]: -12 }}
                >
                  {node.isOpen ? "−" : node.childCount}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-start justify-between gap-5 min-h-[5.5rem] p-5 rounded-2xl border border-border bg-card/40">
        <div className="min-w-0" aria-live="polite">
        {shown ? (
          <div dir="auto">
            <p className="font-bold mb-1" style={{ color: shown.color }}>{shown.title}</p>
            <p className="text-foreground/75">{shown.note || say('There is nothing more to read here.', 'مفيش تفاصيل أكتر هنا.')}</p>
          </div>
        ) : (
          <p className="text-foreground/70">{say('Press any box to read about it. Drag to move the map.', 'دوس على أي مربع عشان تقرا عنه. واسحب عشان تحرك الخريطة.')}</p>
        )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" aria-label={say('Make it smaller', 'صغّر')} className={control} onClick={() => setZoom(Math.max(0.6, zoom / 1.25))}><Minus className="w-4 h-4" /></button>
          <button type="button" aria-label={say('Make it bigger', 'كبّر')} className={control} onClick={() => setZoom(Math.min(3, zoom * 1.25))}><Plus className="w-4 h-4" /></button>
          <button type="button" aria-label={say('Show the whole map', 'وريني الخريطة كلها')} className={control} onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}><Maximize className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}
