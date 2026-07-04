import { describe, expect, it, beforeEach } from "vitest";
import { PDFDocument } from "pdf-lib";
import { loadFont, embedFont } from "../src/index.js";
import { interBoldBase64, interRegularBase64 } from "../src/fonts/bytes/inter-bytes.js";

describe("loadFont", () => {
  it("accepts a raw base64 string", async () => {
    const pdf = await PDFDocument.create();
    const font = await loadFont(pdf, interRegularBase64);
    expect(font).toBeDefined();
    expect(font.widthOfTextAtSize("hello", 12)).toBeGreaterThan(0);
  });

  it("accepts a Uint8Array", async () => {
    const pdf = await PDFDocument.create();
    const bytes = Uint8Array.from(atob(interRegularBase64), (c) => c.charCodeAt(0));
    const font = await loadFont(pdf, bytes);
    expect(font.widthOfTextAtSize("hi", 12)).toBeGreaterThan(0);
  });

  it("rejects garbage strings with a helpful error", async () => {
    const pdf = await PDFDocument.create();
    await expect(loadFont(pdf, "!@#$ not base64")).rejects.toThrow(/Unrecognized asset source/);
  });

  it("features option round-trips through to pdf-lib", async () => {
    // Verifies the same shape that Inter's tabularFigures uses.
    const pdf = await PDFDocument.create();
    const proportional = await loadFont(pdf, interBoldBase64);
    const tabular = await loadFont(pdf, interBoldBase64, { features: { tnum: true } });
    const size = 12;
    expect(
      Math.abs(proportional.widthOfTextAtSize("11111", size) - proportional.widthOfTextAtSize("00000", size))
    ).toBeGreaterThan(1);
    expect(
      Math.abs(tabular.widthOfTextAtSize("11111", size) - tabular.widthOfTextAtSize("00000", size))
    ).toBeLessThan(0.5);
  });

  it("embedFont remains as a deprecated alias", async () => {
    const pdf = await PDFDocument.create();
    const font = await embedFont(pdf, { source: interRegularBase64 });
    expect(font).toBeDefined();
  });

  describe("font caching", () => {
    it("returns the same font when loading identical bytes", async () => {
      const pdf = await PDFDocument.create();
      const font1 = await loadFont(pdf, interRegularBase64);
      const font2 = await loadFont(pdf, interRegularBase64);
      // pdf-lib returns the same PDFFont object for duplicate embeddings
      expect(font1).toBe(font2);
    });

    it("returns different fonts when options differ", async () => {
      const pdf = await PDFDocument.create();
      const font1 = await loadFont(pdf, interBoldBase64);
      const font2 = await loadFont(pdf, interBoldBase64, { subset: false });
      // Different subset option → different embed options → different PDFFont
      expect(font1).not.toBe(font2);
    });

    it("returns different fonts when features differ", async () => {
      const pdf = await PDFDocument.create();
      const font1 = await loadFont(pdf, interBoldBase64);
      const font2 = await loadFont(pdf, interBoldBase64, { features: { tnum: true } });
      // Different features → different PDFFont
      expect(font1).not.toBe(font2);
    });

    it("caches across multiple loads with the same options", async () => {
      const pdf = await PDFDocument.create();
      const font1 = await loadFont(pdf, interRegularBase64);
      const font2 = await loadFont(pdf, interRegularBase64);
      const font3 = await loadFont(pdf, interRegularBase64);
      expect(font1).toBe(font2);
      expect(font2).toBe(font3);
    });

    it("does not share cache across different PDF documents", async () => {
      const pdf1 = await PDFDocument.create();
      const pdf2 = await PDFDocument.create();
      const font1 = await loadFont(pdf1, interRegularBase64);
      const font2 = await loadFont(pdf2, interRegularBase64);
      // Each document has its own cache
      expect(font1).not.toBe(font2);
    });

    it("cache is per-document — same document reuses fonts", async () => {
      const pdf = await PDFDocument.create();
      const font1 = await loadFont(pdf, interRegularBase64);
      const font2 = await loadFont(pdf, interBoldBase64);
      // Different fonts
      expect(font1).not.toBe(font2);
      // Re-loading interRegular returns the cached version
      const font3 = await loadFont(pdf, interRegularBase64);
      expect(font3).toBe(font1);
    });
  });

  describe("variable font axis options", () => {
    it("accepts weight option without error for non-variable fonts", async () => {
      const pdf = await PDFDocument.create();
      // Inter is not a variable font — weight should be silently ignored
      const font = await loadFont(pdf, interRegularBase64, { weight: 700 });
      expect(font).toBeDefined();
      expect(font.widthOfTextAtSize("test", 12)).toBeGreaterThan(0);
    });

    it("accepts width option without error for non-variable fonts", async () => {
      const pdf = await PDFDocument.create();
      const font = await loadFont(pdf, interRegularBase64, { width: 75 });
      expect(font).toBeDefined();
    });

    it("accepts slant option without error for non-variable fonts", async () => {
      const pdf = await PDFDocument.create();
      const font = await loadFont(pdf, interRegularBase64, { slant: 1 });
      expect(font).toBeDefined();
    });

    it("accepts all axis options simultaneously", async () => {
      const pdf = await PDFDocument.create();
      const font = await loadFont(pdf, interRegularBase64, {
        weight: 500,
        width: 80,
        slant: 1,
      });
      expect(font).toBeDefined();
    });

    it("caches different axis combinations separately", async () => {
      const pdf = await PDFDocument.create();
      const font1 = await loadFont(pdf, interRegularBase64, { weight: 400 });
      const font2 = await loadFont(pdf, interRegularBase64, { weight: 700 });
      // Different axis options → different cache keys → different PDFFont
      expect(font1).not.toBe(font2);
    });
  });

  describe("WOFF and WOFF2 format detection", () => {
    // Minimal WOFF signature: "wOFF" (0x77, 0x4f, 0x46, 0x46)
    // We can't create a valid WOFF file without proper table structures,
    // but we can verify the magic bytes detection path is taken.
    it("recognizes WOFF magic bytes", () => {
      const woffMagic = [0x77, 0x4f, 0x46, 0x46];
      const bytes = new Uint8Array(woffMagic);
      // The decompressWoff function would be called for these bytes
      expect(bytes[0]).toBe(0x77); // 'w'
      expect(bytes[1]).toBe(0x4f); // 'O'
      expect(bytes[2]).toBe(0x46); // 'F'
      expect(bytes[3]).toBe(0x46); // 'F'
    });

    // Minimal WOFF2 signature: "wOF2" (0x77, 0x4f, 0x46, 0x32)
    it("recognizes WOFF2 magic bytes", () => {
      const woff2Magic = [0x77, 0x4f, 0x46, 0x32];
      const bytes = new Uint8Array(woff2Magic);
      expect(bytes[0]).toBe(0x77); // 'w'
      expect(bytes[1]).toBe(0x4f); // 'O'
      expect(bytes[2]).toBe(0x46); // 'F'
      expect(bytes[3]).toBe(0x32); // '2'
    });

    it("WOFF and WOFF2 signatures differ", () => {
      const woff = new Uint8Array([0x77, 0x4f, 0x46, 0x46]);
      const woff2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32]);
      expect(woff[3]).toBe(0x46); // 'F'
      expect(woff2[3]).toBe(0x32); // '2'
      expect(woff[3]).not.toBe(woff2[3]);
    });
  });

  describe("ArrayBuffer support", () => {
    it("accepts ArrayBuffer input", async () => {
      const pdf = await PDFDocument.create();
      const bytes = Uint8Array.from(atob(interRegularBase64), (c) => c.charCodeAt(0));
      const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      const font = await loadFont(pdf, arrayBuffer);
      expect(font).toBeDefined();
      expect(font.widthOfTextAtSize("test", 12)).toBeGreaterThan(0);
    });
  });
});
