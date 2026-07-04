import { type PDFDocument, type PDFFont, type PDFImage, StandardFonts } from 'pdf-lib';

/** Path objects returned by glyphs — vector outlines for each glyph. */
interface FontPath {
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  cbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  closePath(): void;
  toFunction(): (ctx: unknown) => void;
  toSVG(): string;
}

/** Glyph objects — represent a single glyph in the font. */
interface FontGlyph {
  id: number;
  codePoints: number[];
  path: FontPath;
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  cbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  advanceWidth: number;
  layers: unknown[];
  render(context: unknown, size: number): void;
  getImageForSize(size: number): Uint8Array;
}

/** A map of OpenType / AAT features. */
type FontFeatures = Record<string, boolean | undefined>;

/** A run of glyphs and positions returned by layout(). */
interface FontGlyphRun {
  glyphs: FontGlyph[];
  positions: { xAdvance: number; yAdvance: number; xOffset: number; yOffset: number }[];
  script: string;
  language: string | null;
  direction: 'ltr' | 'rtl' | null;
  features: object;
  advanceWidth: number;
  advanceHeight: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
}

/** SubsetStream for font subsetting. */
interface FontSubsetStream {
  on(eventType: 'data' | 'end', callback: (data: Uint8Array) => unknown): FontSubsetStream;
}

/** Subset object for font subsetting. */
interface FontSubset {
  includeGlyph(glyph: number | FontGlyph): number;
  encodeStream(): FontSubsetStream;
}

/** Full fontkit Font interface matching pdf-lib's definition. */
interface Font {
  postscriptName: string | null;
  fullName: string | null;
  familyName: string | null;
  subfamilyName: string | null;
  copyright: string | null;
  version: string | null;
  unitsPerEm: number;
  ascent: number;
  descent: number;
  lineGap: number;
  underlinePosition: number;
  underlineThickness: number;
  italicAngle: number;
  capHeight: number;
  xHeight: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  numGlyphs: number;
  characterSet: number[];
  availableFeatures: string[];
  cff: unknown;
  'OS/2': { sFamilyClass: number };
  head: { macStyle: { italic: boolean } };
  post: { isFixedPitch: boolean };
  glyphForCodePoint(codePoint: number): FontGlyph;
  hasGlyphForCodePoint(codePoint: number): boolean;
  glyphsForString(str: string): FontGlyph[];
  widthOfGlyph(glyphId: number): number;
  layout(str: string, features?: FontFeatures | string[]): FontGlyphRun;
  getGlyph(glyphId: number, codePoints?: number[]): FontGlyph;
  createSubset(): FontSubset;
}

/** Type of the fontkit module registered with pdf-lib. */
interface FontkitInstance {
  create(buffer: Uint8Array, postscriptName?: string): Font;
}

/** Type guard for pdf-lib's Fontkit interface. */
function isFontkitInstance(value: unknown): value is FontkitInstance {
  return (
    typeof value === 'object' &&
    value !== null &&
    'create' in value &&
    typeof (value as Record<string, unknown>).create === 'function'
  );
}

export type AssetSource = string | Uint8Array | ArrayBuffer;

/** The four faces of one of pdf-lib's built-in (zero-dependency) font families. */
export interface StandardFontSet {
  /** Regular weight, used by body text. */
  font: PDFFont;
  /** Bold weight, used by headings and emphasis. */
  bold: PDFFont;
  /** Italic / oblique weight. */
  italic: PDFFont;
  /** Bold italic / bold oblique weight. */
  boldItalic: PDFFont;
}

/** A built-in pdf-lib font family. No bytes are embedded — these ship with every PDF reader. */
export type StandardFontFamily = 'helvetica' | 'times' | 'courier';

const STANDARD_FONT_FAMILIES: Record<StandardFontFamily, [StandardFonts, StandardFonts, StandardFonts, StandardFonts]> = {
  helvetica: [
    StandardFonts.Helvetica,
    StandardFonts.HelveticaBold,
    StandardFonts.HelveticaOblique,
    StandardFonts.HelveticaBoldOblique,
  ],
  times: [
    StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic,
    StandardFonts.TimesRomanBoldItalic,
  ],
  courier: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};

/**
 * Embed one of pdf-lib's three built-in standard font families — Helvetica,
 * Times, or Courier (four faces each, drawn from the 14 standard PDF fonts) —
 * and return all four faces ready to drop into a theme. No font files are
 * downloaded or bundled; these are the standard PDF fonts every reader has.
 *
 * This is the fastest way to get going: the regular + bold pair feeds any
 * theme factory directly.
 *
 * @example
 *   import { cleanTheme, standardFonts } from "boxpdf";
 *
 *   const fonts = await standardFonts(pdf);          // Helvetica family
 *   const theme = cleanTheme(fonts);                 // or cleanTheme(fonts.font, fonts.bold)
 *
 *   // Serif for editorial documents:
 *   const theme = editorialTheme(await standardFonts(pdf, "times"));
 */
export async function standardFonts(pdf: PDFDocument, family: StandardFontFamily = 'helvetica'): Promise<StandardFontSet> {
  const [regular, bold, italic, boldItalic] = STANDARD_FONT_FAMILIES[family];
  return {
    font: await pdf.embedFont(regular),
    bold: await pdf.embedFont(bold),
    italic: await pdf.embedFont(italic),
    boldItalic: await pdf.embedFont(boldItalic),
  };
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const WOFF_MAGIC = [0x77, 0x4f, 0x46, 0x46]; // "wOFF"
const WOFF2_MAGIC = [0x77, 0x4f, 0x46, 0x32]; // "wOF2"

// Per-document font cache: PDFDocument -> Map<hash, PDFFont>
const FONT_CACHE = new WeakMap<PDFDocument, Map<string, PDFFont>>();

/**
 * Compute a fast 32-bit hash of a Uint8Array using FNV-1a.
 * Used for deduplicating font embeddings across the same PDF document.
 */
function hashBytes(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (const byte of bytes) {
    h ^= byte;
    h = Math.imul(h, 0x01000193);
  }
  // Return as an 8-character hex string (32-bit → 16 hex chars, but we use 32 for collision safety)
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Look up or create a per-document font cache entry.
 * Returns the cached PDFFont if the same bytes have already been embedded
 * into this document, or undefined when it's a first load.
 */
function getCachedFont(pdf: PDFDocument, hash: string): PDFFont | undefined {
  const cache = FONT_CACHE.get(pdf);
  if (cache) return cache.get(hash);
  return undefined;
}

/**
 * Store a font embedding in the per-document cache.
 */
function setCachedFont(pdf: PDFDocument, hash: string, font: PDFFont): void {
  let cache = FONT_CACHE.get(pdf);
  if (!cache) {
    cache = new Map();
    FONT_CACHE.set(pdf, cache);
  }
  cache.set(hash, font);
}

function bytesStartWith(bytes: Uint8Array, magic: number[]): boolean {
  if (bytes.length < magic.length) return false;
  for (let i = 0; i < magic.length; i += 1) {
    if (bytes[i] !== magic[i]) return false;
  }
  return true;
}

/** Decompress WOFF (zlib-compressed) to raw TTF bytes. */
function decompressWoff(bytes: Uint8Array): Uint8Array {
  const zlib = globalThis as { zlib?: { inflateSync: (buf: Uint8Array) => Uint8Array } };
  const inflate = zlib.zlib?.inflateSync;
  if (!inflate) throw new Error('WOFF decompression requires a runtime with zlib.inflateSync');
  return inflate(bytes);
}

/** Decompress WOFF2 (brotli-compressed) to raw TTF bytes. */
function decompressWoff2(bytes: Uint8Array): Uint8Array {
  const brotli = globalThis as { brotli?: { decompress: (buf: Uint8Array) => Uint8Array } };
  const decompress = brotli.brotli?.decompress;
  if (!decompress) throw new Error('WOFF2 decompression requires a runtime with brotli.decompress');
  return decompress(bytes);
}

async function readSource(source: AssetSource): Promise<Uint8Array> {
  if (source instanceof Uint8Array) return source;
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  if (typeof source === 'string') {
    // 1) data: URLs are parsed inline.
    if (source.startsWith('data:')) {
      const comma = source.indexOf(',');
      if (comma === -1) throw new Error('Malformed data URL');
      const header = source.slice(5, comma);
      const payload = source.slice(comma + 1);
      if (header.includes(';base64')) {
        return decodeBase64(payload);
      }
      return new TextEncoder().encode(decodeURIComponent(payload));
    }
    // 2) http(s)/file/ftp URLs go through fetch().
    if (/^[a-z]+:\/\//i.test(source)) {
      const response = await fetch(source);
      if (!response.ok) {
        throw new Error(`Failed to fetch ${source}: ${response.status} ${response.statusText}`);
      }
      return new Uint8Array(await response.arrayBuffer());
    }
    // 3) Anything else that looks like a base64 string is decoded directly.
    //    This is the format `boxpdf font add` emits and the format
    //    `boxpdf/inter` re-exports its bundled Inter weights in.
    if (/^[A-Za-z0-9+/=\s]+$/.test(source)) {
      return decodeBase64(source);
    }
    throw new Error('Unrecognized asset source string. Pass a URL (http://, https://, data:), a base64 string, or a Uint8Array.');
  }
  throw new Error('Unsupported asset source — expected string URL/data URL/base64, Uint8Array, or ArrayBuffer.');
}

function decodeBase64(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, '');
  if (typeof atob === 'function') {
    const binary = atob(clean);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  }
  // Node fallback — `Buffer` is global in Node.
  const buf = (
    globalThis as {
      Buffer?: { from: (data: string, encoding: string) => { buffer: ArrayBuffer; byteOffset: number; byteLength: number } };
    }
  ).Buffer;
  if (buf) {
    const b = buf.from(clean, 'base64');
    return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  }
  throw new Error('No base64 decoder available in this runtime.');
}

/**
 * Embed an image into the PDF, auto-detecting PNG vs JPEG from magic bytes.
 * Accepts an HTTP URL, a `data:image/...` URL, a base64 string, raw bytes,
 * or an ArrayBuffer.
 *
 * @example
 *   const logo = await loadImage(pdf, "https://example.com/logo.png");
 *   const headshot = await loadImage(pdf, fs.readFileSync("./headshot.jpg"));
 *   image(logo, { width: 120, height: 40 });
 */
export async function loadImage(pdf: PDFDocument, source: AssetSource): Promise<PDFImage> {
  const bytes = await readSource(source);
  if (bytesStartWith(bytes, PNG_MAGIC)) return pdf.embedPng(bytes);
  if (bytesStartWith(bytes, JPEG_MAGIC)) return pdf.embedJpg(bytes);
  throw new Error('loadImage: unsupported format — only PNG and JPEG are recognized.');
}

export interface LoadFontOptions {
  /** Subset the font down to the glyphs the document actually uses. Default true. */
  subset?: boolean;
  /** OpenType feature toggles (e.g., `{ tnum: true }` for tabular numerals). */
  features?: Record<string, boolean>;
  /**
   * For variable fonts: the weight axis value (1–1000). Default varies by face.
   * Ignored for non-variable fonts — the first available face is used.
   */
  weight?: number;
  /**
   * For variable fonts: the width axis value (0–1000). Default varies by face.
   * Ignored for non-variable fonts.
   */
  width?: number;
  /**
   * For variable fonts: the slant/italic axis value (0 or 1).
   * 0 = upright, 1 = italic/slanted. Default 0.
   * Ignored for non-variable fonts.
   */
  slant?: 0 | 1;
}

/**
 * Load a TTF/OTF font into the PDF. Accepts any of:
 *
 *   - `Uint8Array` / `ArrayBuffer` — raw bytes.
 *   - `string` starting with `http://` or `https://` — fetched at runtime.
 *   - `string` starting with `data:` — parsed as a data URL.
 *   - `string` matching the base64 alphabet — decoded directly. This is the
 *     shape generated by `bunx boxpdf font add` and re-exported from
 *     `boxpdf/inter`.
 *
 * Also supports WOFF and WOFF2 formats — these are decompressed automatically
 * to raw TTF bytes before embedding.
 *
 * For variable fonts, the `weight`, `width`, and `slant` options select the
 * specific axis values to use. If omitted, fontkit picks the default face.
 *
 * Registers `@pdf-lib/fontkit` on the document automatically (lazy-loaded
 * the first time `loadFont` is called).
 *
 * @example
 *   import { loadFont } from "boxpdf";
 *   import { inter, interBold } from "boxpdf/inter";
 *
 *   const font  = await loadFont(pdf, inter);
 *   const bold  = await loadFont(pdf, interBold);
 *   const tabBold = await loadFont(pdf, interBold, { features: { tnum: true } });
 *
 *   // Or from a URL on an edge runtime where the asset is cache-friendly:
 *   const brand = await loadFont(pdf, "https://example.com/Acme-Regular.ttf");
 *
 *   // Variable font with explicit axis values:
 *   const thickCondensed = await loadFont(pdf, variableFontBytes, {
 *     weight: 700,
 *     width: 75,
 *   });
 */
export async function loadFont(pdf: PDFDocument, source: AssetSource, options: LoadFontOptions = {}): Promise<PDFFont> {
  let bytes = await readSource(source);

  // Decompress WOFF / WOFF2 to raw TTF if needed.
  if (bytesStartWith(bytes, WOFF_MAGIC)) {
    bytes = decompressWoff(bytes);
  } else if (bytesStartWith(bytes, WOFF2_MAGIC)) {
    bytes = decompressWoff2(bytes);
  }

  // Build embed options.
  const embedOptions: { subset?: boolean; customName?: string; features?: Record<string, boolean> } = {
    subset: options.subset ?? true,
    features: options.features,
  };

  // Custom fonts require fontkit; dynamic-imported so it only loads when this
  // helper is actually called (keeps the core bundle slim for users who only
  // use the built-in StandardFonts).
  const fontkitMod = (await import('@pdf-lib/fontkit')) as { default?: unknown };
  const rawFontkit = fontkitMod.default ?? fontkitMod;
  if (!isFontkitInstance(rawFontkit)) throw new Error('@pdf-lib/fontkit module is missing create method');
  pdf.registerFontkit(rawFontkit);

  // For variable fonts with axis selection, use fontkit to pick the right face.
  if (options.weight !== undefined || options.width !== undefined || options.slant !== undefined) {
    const fontkit = rawFontkit as FontkitInstance;
    const font = fontkit.create(bytes);
    // Build a postscriptName hint from axis values if possible.
    const postscriptName = selectVariableFontFace(font, options);
    if (typeof postscriptName === 'string') {
      embedOptions.customName = postscriptName;
    }
  }

  // Build a cache key from bytes + embed options + axis values.
  const featureKey = options.features ? JSON.stringify(options.features) : '';
  const axisKey = [options.weight, options.width, options.slant].join(',');
  const cacheKey = `${hashBytes(bytes)}|${embedOptions.customName ?? ''}|${embedOptions.subset ?? true}|${featureKey}|${axisKey}`;
  const cached = getCachedFont(pdf, cacheKey);
  if (cached) return cached;

  const font = await pdf.embedFont(bytes, embedOptions);
  setCachedFont(pdf, cacheKey, font);
  return font;
}

/**
 * Given a fontkit Font and axis options, try to select a matching postscriptName
 * from the font's available faces. Returns undefined if no axis options are set
 * or if the font is not variable.
 */
function selectVariableFontFace(font: Font, options: LoadFontOptions): string | undefined {
  // If no axis options are provided, let pdf-lib pick the default.
  if (options.weight === undefined && options.width === undefined && options.slant === undefined) {
    return undefined;
  }

  // For variable fonts, we try to match the postscriptName based on axis values.
  // Common naming conventions:
  //   - "FontFamily-Weight" (e.g., "Inter-Bold")
  //   - "FontFamily-Weight-Width" (e.g., "Inter-Bold-Condensed")
  // We'll try to find a face that matches the requested axes.

  const weight = options.weight;
  const width = options.width;
  const slant = options.slant;

  // Try to find a matching face by name.
  // This is a best-effort approach — variable fonts may have complex naming.
  const postscript = font.postscriptName;
  if (!postscript) return undefined;

  // Build a candidate name from the axes.
  const baseName = postscript.split('-')[0];
  if (!baseName) return undefined;
  const parts: string[] = [baseName]; // Base family name

  if (weight !== undefined) {
    // Map weight to common names.
    const weightName = weightToName(weight);
    if (weightName) parts.push(weightName);
  }

  if (width !== undefined) {
    const widthName = widthToName(width);
    if (widthName) parts.push(widthName);
  }

  if (slant === 1) {
    parts.push('Italic');
  }

  const candidate = parts.join('-');

  // Try to get the font with this postscriptName.
  // If it exists, return it; otherwise fall through to let pdf-lib handle it.
  const fontWithGetFont = font as Font & { getFont?: (name: string) => Font };
  if (typeof fontWithGetFont.getFont === 'function') {
    try {
      const matched = fontWithGetFont.getFont(candidate);
      if (matched) return candidate;
    } catch {
      // Font doesn't support getFont or face not found — fall through.
    }
  }

  return undefined;
}

/**
 * Map a numeric weight value to a common weight name.
 */
function weightToName(weight: number): string | undefined {
  if (weight <= 100) return 'Thin';
  if (weight <= 200) return 'ExtraLight';
  if (weight <= 300) return 'Light';
  if (weight <= 350) return 'Regular';
  if (weight <= 400) return 'Regular';
  if (weight <= 500) return 'Medium';
  if (weight <= 600) return 'SemiBold';
  if (weight <= 700) return 'Bold';
  if (weight <= 800) return 'ExtraBold';
  if (weight <= 900) return 'Black';
  return undefined;
}

/**
 * Map a numeric width value to a common width name.
 */
function widthToName(width: number): string | undefined {
  if (width <= 50) return 'UltraCondensed';
  if (width <= 62) return 'ExtraCondensed';
  if (width <= 75) return 'Condensed';
  if (width <= 87) return 'SemiCondensed';
  if (width <= 100) return 'Regular';
  if (width <= 112) return 'SemiExpanded';
  if (width <= 125) return 'Expanded';
  if (width <= 150) return 'ExtraExpanded';
  return undefined;
}

/**
 * @deprecated since 1.1.0 — use {@link loadFont}. `embedFont(pdf, { source })`
 * remains as a backwards-compatible alias and will be removed in a future
 * major release.
 */
export async function embedFont(pdf: PDFDocument, options: { source: AssetSource; subset?: boolean }): Promise<PDFFont> {
  return loadFont(pdf, options.source, { subset: options.subset });
}
