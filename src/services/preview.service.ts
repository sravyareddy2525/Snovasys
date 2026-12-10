import type { DocumentRecord } from "@/types";

const TEXT_LINES_PER_PAGE = 55;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function getPdfPageCount(buffer: Buffer): Promise<number> {
  const mupdf = await import("mupdf");
  const pdfDoc = mupdf.Document.openDocument(buffer, "application/pdf");
  try {
    return Math.max(1, pdfDoc.countPages());
  } finally {
    pdfDoc.destroy();
  }
}

export async function getDocumentPageCount(
  doc: DocumentRecord,
  plaintext: Buffer
): Promise<number> {
  if (doc.mime_type === "text/plain") {
    const lines = plaintext.toString("utf8").split(/\r?\n/);
    return Math.max(1, Math.ceil(lines.length / TEXT_LINES_PER_PAGE));
  }
  if (doc.mime_type === "application/pdf") {
    return getPdfPageCount(plaintext);
  }
  return 1;
}

export type PreviewResult =
  | {
      kind: "image";
      buffer: Buffer;
      contentType: "image/png";
      totalPages: number;
    }
  | {
      kind: "text";
      lines: string[];
      page: number;
      totalPages: number;
      watermark: string;
    };

async function applyWatermarkOverlay(
  imageBuffer: Buffer,
  watermarkText: string,
  maxWidth = 1400
): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const base = sharp(imageBuffer)
    .rotate()
    .resize({ width: maxWidth, height: 2000, fit: "inside", withoutEnlargement: true });

  const meta = await base.metadata();
  const width = meta.width ?? 800;
  const height = meta.height ?? 1000;

  const svgOverlay = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="wm" width="420" height="200" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
          <text x="12" y="100" fill="rgba(124, 58, 237, 0.24)" font-family="sans-serif" font-size="14" font-weight="600">
            ${escapeXml(watermarkText)}
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wm)" />
    </svg>
  `);

  return base
    .composite([{ input: svgOverlay, top: 0, left: 0 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

export async function renderSafePreview(params: {
  doc: DocumentRecord;
  plaintext: Buffer;
  page: number;
  viewerEmail: string;
}): Promise<PreviewResult> {
  const { doc, plaintext, page, viewerEmail } = params;
  const timestamp = new Date().toISOString();
  const watermarkText = `TRUSTVAULT PROTECTED • ${viewerEmail} • ${timestamp}`;

  if (doc.mime_type === "text/plain") {
    const allLines = plaintext.toString("utf8").split(/\r?\n/);
    const totalPages = Math.max(
      1,
      Math.ceil(allLines.length / TEXT_LINES_PER_PAGE)
    );
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * TEXT_LINES_PER_PAGE;
    const lines = allLines.slice(start, start + TEXT_LINES_PER_PAGE);

    return {
      kind: "text",
      lines,
      page: safePage,
      totalPages,
      watermark: watermarkText,
    };
  }

  if (doc.mime_type === "image/png" || doc.mime_type === "image/jpeg") {
    const derivedPng = await applyWatermarkOverlay(plaintext, watermarkText, 1280);
    return {
      kind: "image",
      buffer: derivedPng,
      contentType: "image/png",
      totalPages: 1,
    };
  }

  // application/pdf: server-side rasterisation via MuPDF WASM (never sends raw PDF bytes)
  const mupdf = await import("mupdf");
  const pdfDoc = mupdf.Document.openDocument(plaintext, "application/pdf");
  let totalPages = 1;
  let rawPagePng: Buffer;

  try {
    totalPages = Math.max(1, pdfDoc.countPages());
    const safePage = Math.min(Math.max(1, page), totalPages);
    const pdfPage = pdfDoc.loadPage(safePage - 1);
    try {
      const pixmap = pdfPage.toPixmap(
        mupdf.Matrix.scale(2, 2),
        mupdf.ColorSpace.DeviceRGB,
        false,
        true
      );
      try {
        rawPagePng = Buffer.from(pixmap.asPNG());
      } finally {
        pixmap.destroy();
      }
    } finally {
      pdfPage.destroy();
    }
  } finally {
    pdfDoc.destroy();
  }

  const watermarkedPng = await applyWatermarkOverlay(rawPagePng, watermarkText, 1400);

  return {
    kind: "image",
    buffer: watermarkedPng,
    contentType: "image/png",
    totalPages,
  };
}
