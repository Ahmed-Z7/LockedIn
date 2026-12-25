import { storable } from "@shared/text";
import { say } from "@/contexts/LanguageContext";

/** Reads the text of study files in the browser, so large uploads never have to leave the device. */

const PICTURE_TYPES = [".jpg", ".jpeg", ".png", ".webp"];
export const READABLE_TYPES = [".pdf", ".pptx", ".docx", ".txt", ".md", ...PICTURE_TYPES];

/** Enough for a long textbook chapter; the server refuses more than 500,000 characters. */
export const MAX_MATERIAL_CHARS = 400_000;

const OLD_OFFICE_TYPES: Record<string, string> = { ".doc": ".docx", ".ppt": ".pptx" };

/** An error whose message can be shown to the student as it is. */
export class UnreadableFileError extends Error {}

/** Scanned pages are read by the AI on the server, so there is a limit. */
const MAX_SCANNED_PAGES = 40;
const PAGES_PER_REQUEST = 4;
const REQUESTS_AT_ONCE = 3;
/** Sharp enough to read small print, and a few hundred KB per page. */
const SCAN_LONG_SIDE = 1400;
const TRIES = 3;

export type ReadOptions = {
  maxChars?: number;
  /** Reads JPEG pages, given as base64, and returns their text. */
  readPages: (pages: string[]) => Promise<string>;
  onProgress?: (message: string) => void;
};

const letterCount = (text: string) => text.replace(/\s/g, "").length;

function extensionOf(name: string): string {
  return name.slice(name.lastIndexOf(".")).toLowerCase();
}

/** Returns why a file can't be read, or null when its type is supported. */
export function unsupportedReason(name: string): string | null {
  const extension = extensionOf(name);
  if (READABLE_TYPES.includes(extension)) return null;
  const newer = OLD_OFFICE_TYPES[extension];
  if (newer) return say(`${name} is an old Office file. Save it as ${newer} or PDF and add it again.`, `${name} ملف أوفيس قديم. احفظه ${newer} أو PDF وارفعه تاني.`);
  return say(`We can't read ${name}. Add a PDF, PPTX, DOCX, TXT or MD file, or a photo.`, `مش بنعرف نقرا ${name}. ارفع ملف PDF أو PPTX أو DOCX أو TXT أو MD أو صورة.`);
}

/**
 * Some PDFs, often Arabic ones, show the right letters but store others, such as "ÇáÎáíÉ" or empty boxes.
 * Their pages have to be read as pictures.
 */
function isGarbled(text: string): boolean {
  const total = letterCount(text);
  const boxes = text.match(/[\uE000-\uF8FF\uFFFD\u0001-\u0008\u000E-\u001F]/g)?.length ?? 0;
  const accented = text.match(/[\u00A1-\u00FF]/g)?.length ?? 0;
  return boxes > total * 0.1 || accented > total * 0.3;
}

function toJpeg(canvas: HTMLCanvasElement): string {
  const url = canvas.toDataURL("image/jpeg", 0.6);
  return url.slice(url.indexOf(",") + 1);
}

/** Sends pages a few at a time. `getPage` draws one only when it is its turn, to keep memory low. */
async function readScans(count: number, getPage: (index: number) => Promise<string>, options: ReadOptions): Promise<string> {
  const starts = Array.from({ length: Math.ceil(count / PAGES_PER_REQUEST) }, (_, i) => i * PAGES_PER_REQUEST);
  const texts: string[] = [];
  let next = 0;
  let done = 0;
  let failure: unknown;
  const work = async () => {
    while (next < starts.length) {
      const turn = next++;
      const pages: string[] = [];
      for (let i = starts[turn]; i < Math.min(count, starts[turn] + PAGES_PER_REQUEST); i++) pages.push(await getPage(i));
      for (let attempt = 1; attempt <= TRIES; attempt++) {
        try {
          texts[turn] = await options.readPages(pages);
          break;
        } catch (error) {
          failure = error;
          if (attempt < TRIES) await new Promise(resolve => setTimeout(resolve, attempt * 2000));
        }
      }
      done += pages.length;
      options.onProgress?.(say(`Reading scanned pages: ${done} of ${count}`, `بنقرا الصفحات المصورة: ${done} من ${count}`));
    }
  };
  options.onProgress?.(say(`Reading scanned pages: 0 of ${count}`, `بنقرا الصفحات المصورة: 0 من ${count}`));
  await Promise.all(Array.from({ length: REQUESTS_AT_ONCE }, work));
  const text = texts.filter(Boolean).join("\n\n");
  // Some missing pages still leave a useful plan
  if (!text && failure) throw new UnreadableFileError(failure instanceof Error ? failure.message : say("We couldn't read the pages. Try again.", 'ماقدرناش نقرا الصفحات. جرب تاني.'));
  return text;
}

async function readPdf(file: File, maxChars: number, options: ReadOptions): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const loading = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await loading.promise;
    let text = "";
    let read = 0;
    for (let number = 1; number <= pdf.numPages && text.length < maxChars; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      text += items.map(item => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("") + "\n\n";
      page.cleanup();
      read = number;
      if (number % 10 === 0) options.onProgress?.(say(`Reading page ${number} of ${pdf.numPages}`, `بنقرا صفحة ${number} من ${pdf.numPages}`));
    }

    // A scan has no text, or only a stamp or page number on each page
    if (letterCount(text) >= Math.max(40, read * 30) && !isGarbled(text)) return text;
    const scanned = await readScans(Math.min(pdf.numPages, MAX_SCANNED_PAGES), async index => {
      const page = await pdf.getPage(index + 1);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: SCAN_LONG_SIDE / Math.max(size.width, size.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      page.cleanup();
      return toJpeg(canvas);
    }, options);
    return isGarbled(text) || letterCount(scanned) > letterCount(text) ? scanned || text : text;
  } finally {
    await loading.destroy();
  }
}

async function readPicture(file: File, options: ReadOptions): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, SCAN_LONG_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency, and would turn it black
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return await readScans(1, async () => toJpeg(canvas), options);
}

/** Joins the text runs of each paragraph. Word and PowerPoint use the same layout, with different prefixes. */
function readParagraphs(xml: string, prefix: "a" | "w"): string {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName(`${prefix}:p`))
    .map(p => Array.from(p.getElementsByTagName(`${prefix}:t`)).map(t => t.textContent ?? "").join(""))
    .filter(line => line.trim())
    .join("\n");
}

async function readOffice(file: File, kind: "pptx" | "docx"): Promise<string> {
  const { unzipSync, strFromU8 } = await import("fflate");
  const wanted = kind === "docx" ? /^word\/document\.xml$/ : /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: entry => wanted.test(entry.name) });
  const read = (name: string, prefix: "a" | "w") => (files[name] ? readParagraphs(strFromU8(files[name]), prefix) : "");

  if (kind === "docx") return read("word/document.xml", "w");

  const numberOf = (name: string) => Number(name.match(/\d+/)![0]);
  const names = Object.keys(files).sort((a, b) => numberOf(a) - numberOf(b));
  const slides = names.filter(name => name.startsWith("ppt/slides/")).map(name => read(name, "a"));
  const notes = names.filter(name => name.startsWith("ppt/notesSlides/")).map(name => read(name, "a"));
  return [...slides, ...notes].filter(Boolean).join("\n\n");
}

export async function extractText(file: File, options: ReadOptions): Promise<string> {
  const maxChars = options.maxChars ?? MAX_MATERIAL_CHARS;
  const reason = unsupportedReason(file.name);
  if (reason) throw new UnreadableFileError(reason);

  const extension = extensionOf(file.name);
  let text: string;
  try {
    if (extension === ".pdf") text = await readPdf(file, maxChars, options);
    else if (PICTURE_TYPES.includes(extension)) text = await readPicture(file, options);
    else if (extension === ".pptx") text = await readOffice(file, "pptx");
    else if (extension === ".docx") text = await readOffice(file, "docx");
    else text = await file.text();
  } catch (error) {
    if (error instanceof UnreadableFileError) throw error;
    console.error(`Could not read ${file.name}`, error);
    throw new UnreadableFileError(say(`We couldn't open ${file.name}. Maybe the file is broken or has a password.`, `ماقدرناش نفتح ${file.name}. ممكن يكون بايظ أو عليه باسورد.`));
  }

  // Older Arabic fonts store each shape of a letter apart, and "fi" can be one character
  text = text.replace(/[\uFB00-\uFEFC]+/g, shapes => shapes.normalize("NFKC")).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (letterCount(text) < 40) {
    throw new UnreadableFileError(say(`${file.name} has almost no text. If it is a photo, try a clearer one.`, `${file.name} مفيهوش كلام تقريبًا. لو صورة، جرب واحدة أوضح.`));
  }
  return storable(text.slice(0, maxChars));
}
