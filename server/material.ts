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

/** Shortens material to about `maxChars` by taking passages from all along it, not only its start. */
export function sampleMaterial(content: string, maxChars: number, passages = 6): string {
  const text = content.trim();
  if (text.length <= maxChars) return text;
  const size = Math.floor(maxChars / passages);
  const step = (text.length - size) / (passages - 1);
  return Array.from({ length: passages }, (_, i) => {
    const start = Math.round(i * step);
    return text.slice(start, start + size);
  }).join("\n...\n");
}

/** Names a part by its first line that reads like a heading or a sentence, for when the AI can't name it. */
export function titleFromText(part: string, maxChars = 70): string | null {
  const line = part.split("\n").map(l => l.replace(/\s+/g, " ").trim()).find(l => (l.match(/[A-Za-z\u00C0-\u024F\u0600-\u06FF]/g)?.length ?? 0) >= 8);
  if (!line) return null;
  if (line.length <= maxChars) return line;
  const cut = line.slice(0, maxChars);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 20 ? cut.lastIndexOf(" ") : maxChars)}…`;
}
