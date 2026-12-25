/** Reads the text of study files in the browser, so large uploads never have to leave the device. */

export const READABLE_TYPES = [".pdf", ".pptx", ".docx", ".txt", ".md"];

/** Enough for a long textbook chapter; the server refuses more than 500,000 characters. */
export const MAX_MATERIAL_CHARS = 400_000;

const OLD_OFFICE_TYPES: Record<string, string> = { ".doc": ".docx", ".ppt": ".pptx" };

/** An error whose message can be shown to the student as it is. */
export class UnreadableFileError extends Error {}

function extensionOf(name: string): string {
  return name.slice(name.lastIndexOf(".")).toLowerCase();
}

/** Returns why a file can't be read, or null when its type is supported. */
export function unsupportedReason(name: string): string | null {
  const extension = extensionOf(name);
  if (READABLE_TYPES.includes(extension)) return null;
  const newer = OLD_OFFICE_TYPES[extension];
  if (newer) return `${name} is in an old Office format. Save it as ${newer} or PDF and upload it again.`;
  return `${name} can't be read. Upload a PDF, PPTX, DOCX, TXT or MD file.`;
}

async function readPdf(file: File, maxChars: number): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

  const loading = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await loading.promise;
    let text = "";
    for (let number = 1; number <= pdf.numPages && text.length < maxChars; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      text += items.map(item => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")).join("") + "\n\n";
      page.cleanup();
    }
    return text;
  } finally {
    await loading.destroy();
  }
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

export async function extractText(file: File, maxChars = MAX_MATERIAL_CHARS): Promise<string> {
  const reason = unsupportedReason(file.name);
  if (reason) throw new UnreadableFileError(reason);

  const extension = extensionOf(file.name);
  let text: string;
  try {
    if (extension === ".pdf") text = await readPdf(file, maxChars);
    else if (extension === ".pptx") text = await readOffice(file, "pptx");
    else if (extension === ".docx") text = await readOffice(file, "docx");
    else text = await file.text();
  } catch (error) {
    console.error(`Could not read ${file.name}`, error);
    throw new UnreadableFileError(`${file.name} couldn't be opened. It may be damaged or locked with a password.`);
  }

  // Postgres can't store null characters, which some PDFs contain
  text = text.replace(/\u0000/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.replace(/\s/g, "").length < 40) {
    throw new UnreadableFileError(`${file.name} has almost no text to read. If it is scanned or made of pictures, upload a version with real text.`);
  }
  return text.slice(0, maxChars);
}
