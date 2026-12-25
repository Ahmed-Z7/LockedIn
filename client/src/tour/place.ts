export type Box = { left: number; top: number; width: number; height: number };
export type Side = 'below' | 'above' | 'right' | 'left' | 'over';
type Size = { width: number; height: number };
type Input = {
  target: Box | null;
  card: Size;
  view: Size;
  /** The side in use. It stays until the card no longer fits there, so the card doesn't jump while the page scrolls. */
  side: Side | null;
};
export type Spot = {
  side: Side;
  card: { x: number; y: number };
  /** The middle of the octopus, and the width of its body. */
  octopus: { x: number; y: number; width: number };
};

const EDGE = 16;
const GAP = 22;
/** Height of the octopus compared with its width. */
const TALL = 0.77;

const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)));

/** Finds room for the card and the octopus next to the element they explain. */
export function place({ target, card, view, side }: Input): Spot {
  const isPhone = view.width < 700;

  if (!target) {
    const width = isPhone ? 190 : 250;
    const total = width * TALL + card.height;
    const top = between((view.height - total) / 2, EDGE, view.height - total - EDGE);
    const x = view.width / 2;
    return { side: 'over', card: { x: x - card.width / 2, y: top + width * TALL }, octopus: { x, y: top + (width * TALL) / 2, width } };
  }

  const [right, bottom] = [target.left + target.width, target.top + target.height];
  const [middleX, middleY] = [target.left + target.width / 2, target.top + target.height / 2];

  if (isPhone) {
    // The card keeps to the bottom or the top of the screen, with the octopus between it and the element.
    const width = 104;
    const need = card.height + width * TALL + EDGE;
    const fits = { below: view.height - bottom >= need, above: target.top >= need };
    const kept = side === 'below' || side === 'above' ? side : null;
    const pick = kept && fits[kept] ? kept : fits.below ? 'below' : fits.above ? 'above' : middleY < view.height / 2 ? 'below' : 'above';
    const y = pick === 'below' ? view.height - card.height - EDGE : EDGE;
    return {
      side: pick,
      card: { x: (view.width - card.width) / 2, y },
      octopus: { x: view.width - EDGE - width * 0.62, y: pick === 'below' ? y - width * TALL * 0.42 : y + card.height + width * TALL * 0.5, width },
    };
  }

  const width = 170;
  const block = { width: width + GAP + card.width, height: Math.max(card.height, width * TALL) };
  const fits: Record<Side, boolean> = {
    below: view.height - bottom >= block.height + GAP * 2 + EDGE,
    above: target.top >= block.height + GAP * 2 + EDGE,
    right: view.width - right >= block.width + GAP * 2 + EDGE,
    left: target.left >= block.width + GAP * 2 + EDGE,
    over: true,
  };
  const pick = side && side !== 'over' && fits[side] ? side : (['below', 'above', 'right', 'left', 'over'] as const).find((option) => fits[option])!;

  let left = between(middleX - block.width / 2, EDGE, view.width - block.width - EDGE);
  let top = between(middleY - block.height / 2, EDGE, view.height - block.height - EDGE);
  if (pick === 'below') top = bottom + GAP * 2;
  if (pick === 'above') top = target.top - GAP * 2 - block.height;
  if (pick === 'right') left = right + GAP * 2;
  if (pick === 'left') left = target.left - GAP * 2 - block.width;
  if (pick === 'over') top = view.height - block.height - EDGE;

  // The octopus stands on the side of the card that is closer to the element.
  const isAfter = pick === 'left';
  return {
    side: pick,
    card: { x: isAfter ? left : left + width + GAP, y: top + (block.height - card.height) / 2 },
    octopus: { x: isAfter ? left + card.width + GAP + width / 2 : left + width / 2, y: top + block.height / 2, width },
  };
}
