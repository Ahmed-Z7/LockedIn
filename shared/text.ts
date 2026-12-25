/** Halves of a character, which PDFs with equations or unusual fonts often contain. */
const BROKEN_CHARACTERS = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Removes what the database refuses to store: null characters and halves of characters. */
export function storable(text: string): string {
  let clean = text.replace(/\u0000/g, "");
  // Two broken halves in a row share the character between them, so one pass can leave the second
  while (clean.search(BROKEN_CHARACTERS) !== -1) clean = clean.replace(BROKEN_CHARACTERS, "$1");
  return clean;
}
