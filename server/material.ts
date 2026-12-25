/** Below this size there is too little to share out, so every level gets the whole text. */
const MIN_CHARS_TO_SPLIT = 4000;

/** Cuts study material into consecutive parts of similar length, without cutting words. */
export function splitMaterial(content: string, parts: number): string[] {
  const text = content.trim();
  if (parts <= 1) return [text];
  if (text.length < MIN_CHARS_TO_SPLIT) return Array.from({ length: parts }, () => text);

  const cuts = [0];
  for (let i = 1; i < parts; i++) {
    const target = Math.floor((text.length * i) / parts);
    const space = text.slice(target, target + 200).search(/\s/);
    cuts.push(space === -1 ? target : target + space);
  }
  cuts.push(text.length);
  return cuts.slice(0, -1).map((start, i) => text.slice(start, cuts[i + 1]).trim());
}
