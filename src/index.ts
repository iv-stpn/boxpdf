/**
 * boxpdf — Tiny box-layout DSL over pdf-lib.
 *
 * Compose PDFs with vstack/hstack/text/image/spacer/hline/vline. Sized,
 * padded, bordered, justified, aligned, and word-wrapped — no coordinate
 * math required. Works in any runtime that runs pdf-lib (Node, Cloudflare
 * Workers, Deno, browsers).
 */

export type { PDFFont, PDFImage, PDFPage } from 'pdf-lib';
// Re-export the pdf-lib symbols you need on the common path so a basic
// document needs no direct `pdf-lib` import. pdf-lib is a peer dependency.
export { PDFDocument, StandardFonts } from 'pdf-lib';
export {
  type AssetSource,
  embedFont,
  type LoadFontOptions,
  loadFont,
  loadImage,
  type StandardFontFamily,
  type StandardFontSet,
  standardFonts,
} from './assets';
export { Colors, hex, rgb255 } from './colors';
export type {
  DocumentMetadata,
  FlowOptions,
  PageContext,
  PageOptions,
  PageSize,
  RenderFlowProfileCallback,
  RenderFlowProfileEvent,
} from './document';
export { flowToPdf, PageSizes, pageContent, pageInner, renderFlow, renderToPdf } from './document';
export { formatCurrency } from './format';
export type { MainAxis, MainAxisLayout, MeasureProfileEvent } from './measure';
export { measure, measureContent, resolveMainAxis } from './measure';
export type { TextOptions } from './nodes';
export {
  aspectRatio,
  flex,
  group,
  hline,
  hstack,
  image,
  imageFit,
  inlineNode,
  keepTogether,
  link,
  linkRun,
  paragraph,
  run,
  spacer,
  svgPath,
  text,
  vline,
  vstack,
} from './nodes';
export type {
  InlineNodeRun,
  InlineVerticalAlign,
  ParagraphFloat,
  ParagraphFloatLayout,
  ParagraphItem,
  ParagraphLayout,
  ParagraphProps,
  ParagraphRun,
  TextRunStyle,
} from './paragraph';
export { type RenderOptions, render } from './render';
export type { StreamFlowOptions, StreamPageContext } from './stream';
export { nodeAdapter, streamFlow } from './stream';
export { defineStyles } from './styles';
export type { CellVerticalAlign, ColumnSpec, ColumnWidth, TableCell, TableCellInput, TableDivider, TableOptions } from './table';
export { table } from './table';
export type {
  Theme,
  ThemeColors,
  ThemedTextStyle,
  ThemeFonts,
  ThemeRadii,
  ThemeSpacing,
  ThemeType,
} from './theme';
export { brutalistTheme } from './themes/brutalist';
export { cleanTheme } from './themes/clean';
export { editorialTheme } from './themes/editorial';
export { stripeTheme } from './themes/stripe';

export type {
  Align,
  BackgroundImage,
  Border,
  BorderSides,
  BoxStyle,
  BreakInside,
  CrossAxis,
  Edges,
  EdgesInput,
  Fragmentation,
  Justify,
  Node,
  Overflow,
  Position,
  RGB,
  Size,
  TextProps,
} from './types';
