import path from "node:path";
import { ValidationError } from "@/lib/security/errors";

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "text/plain",
]);

const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".txt": "text/plain",
};

const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".dll", ".bat", ".cmd", ".sh", ".ps1", ".vbs", ".js", ".mjs",
  ".html", ".htm", ".svg", ".xml", ".php", ".py", ".rb", ".jar", ".msi",
]);

export interface ValidatedFile {
  safeOriginalFilename: string;
  mimeType: "application/pdf" | "image/png" | "image/jpeg" | "text/plain";
  sizeBytes: number;
  buffer: Buffer;
}

/**
 * Sanitises a filename for display/metadata only (never used as a storage path).
 */
export function sanitiseFilename(rawName: string): string {
  const base = path.basename(rawName).replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, "_");
  const trimmed = base.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") {
    return "untitled";
  }
  return trimmed.slice(0, 200);
}

/**
 * Validates file signature (magic bytes) to prevent MIME-type spoofing.
 */
function matchesMagicBytes(buffer: Buffer, expectedMime: string): boolean {
  if (expectedMime === "application/pdf") {
    // %PDF-
    return (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }

  if (expectedMime === "image/png") {
    // 89 50 4E 47 0D 0A 1A 0A
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return buffer.length >= 8 && sig.every((b, i) => buffer[i] === b);
  }

  if (expectedMime === "image/jpeg") {
    // FF D8 FF
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (expectedMime === "text/plain") {
    // Reject binary control characters (except \t, \n, \r) and null bytes
    for (let i = 0; i < Math.min(buffer.length, 8192); i++) {
      const byte = buffer[i]!;
      if (byte === 0x00) return false;
      if (byte < 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0d) {
        return false;
      }
    }
    return true;
  }

  return false;
}

export function validateUploadedFile(
  filename: string,
  claimedMimeType: string,
  buffer: Buffer
): ValidatedFile {
  if (!buffer || buffer.length === 0) {
    throw new ValidationError("Empty files cannot be uploaded");
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new ValidationError(
      `File exceeds maximum allowed size of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB`
    );
  }

  const safeOriginalFilename = sanitiseFilename(filename);
  const ext = path.extname(safeOriginalFilename).toLowerCase();

  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new ValidationError(`File type '${ext}' is not permitted for security reasons`);
  }

  const expectedMimeFromExt = EXTENSION_TO_MIME[ext];
  if (!expectedMimeFromExt) {
    throw new ValidationError(
      "Unsupported file format. Allowed formats: PDF, PNG, JPEG, TXT"
    );
  }

  const normalizedClaimedMime = claimedMimeType.toLowerCase().split(";")[0]?.trim() ?? "";
  if (
    normalizedClaimedMime &&
    normalizedClaimedMime !== "application/octet-stream" &&
    normalizedClaimedMime !== expectedMimeFromExt
  ) {
    throw new ValidationError(
      `File extension (${ext}) does not match declared MIME type (${normalizedClaimedMime})`
    );
  }

  if (!matchesMagicBytes(buffer, expectedMimeFromExt)) {
    throw new ValidationError(
      `File content signature does not match ${expectedMimeFromExt}`
    );
  }

  return {
    safeOriginalFilename,
    mimeType: expectedMimeFromExt as ValidatedFile["mimeType"],
    sizeBytes: buffer.length,
    buffer,
  };
}
