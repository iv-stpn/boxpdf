import type { PDFDocument, PDFFont } from "pdf-lib";
import {
  tiktokSansRegularBase64,
  tiktokSansBoldBase64,
  tiktokSansItalicBase64
} from "./bytes/tiktok-sans-bytes.js";
import { loadFont } from "../assets.js";

/**
 * TikTok Sans Regular (Latin + Latin-1 + common punctuation + currency, ~81 KB subset).
 * Pass to `loadFont(pdf, tiktokSans)` to embed.
 */
export const tiktokSans: string = tiktokSansRegularBase64;

/** TikTok Sans Bold, same subset. */
export const tiktokSansBold: string = tiktokSansBoldBase64;

/** TikTok Sans Italic, same subset. */
export const tiktokSansItalic: string = tiktokSansItalicBase64;

/**
 * Embed [TikTok Sans](https://github.com/tiktok/TikTokSans) Regular + Bold
 * (and optionally Italic and a tabular-figure variant pair) into the PDF
 * document. Returns `PDFFont` objects you can plug straight into any boxpdf
 * theme factory.
 *
 * These are static instances (Regular 400, Bold 700, Italic) extracted from the
 * TikTok Sans variable font and subsetted to Latin + Latin-1 + common
 * punctuation + currency. Convenience helper around the raw `tiktokSans` /
 * `tiktokSansBold` / `tiktokSansItalic` exports — you can also call
 * `loadFont(pdf, tiktokSans)` etc. directly if you only want one face.
 *
 * @example
 *   import { PDFDocument } from "pdf-lib";
 *   import { cleanTheme, renderFlow, text, vstack } from "boxpdf";
 *   import { embedTikTokSans } from "boxpdf/tiktok-sans";
 *
 *   const pdf = await PDFDocument.create();
 *   const { font, bold } = await embedTikTokSans(pdf);
 *   const theme = cleanTheme(font, bold);
 */
export async function embedTikTokSans(
  pdf: PDFDocument,
  options: { italic?: boolean; tabularFigures?: boolean } = {}
): Promise<{
  font: PDFFont;
  bold: PDFFont;
  italic?: PDFFont;
  /** TikTok Sans Regular with the OpenType `tnum` feature on — every digit has
   *  the same advance width so money columns and tables align perfectly.
   *  Only returned when `tabularFigures: true`. */
  tabularFont?: PDFFont;
  /** Same as `tabularFont` but bold. Use for emphasized amounts. */
  tabularBold?: PDFFont;
}> {
  const font = await loadFont(pdf, tiktokSans);
  const bold = await loadFont(pdf, tiktokSansBold);
  const italic = options.italic ? await loadFont(pdf, tiktokSansItalic) : undefined;
  const tabularFont = options.tabularFigures
    ? await loadFont(pdf, tiktokSans, { features: { tnum: true } })
    : undefined;
  const tabularBold = options.tabularFigures
    ? await loadFont(pdf, tiktokSansBold, { features: { tnum: true } })
    : undefined;
  return { font, bold, italic, tabularFont, tabularBold };
}
