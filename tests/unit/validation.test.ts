import { describe, it, expect } from "vitest";
import { validateUploadedFile, sanitiseFilename } from "@/lib/validation/file";
import { encryptFileBuffer, decryptFileBuffer } from "@/lib/storage/crypto";
import { registerSchema } from "@/lib/validation/schemas";

describe("File Validation & Crypto Unit Tests", () => {
  it("rejects empty files", () => {
    expect(() =>
      validateUploadedFile("empty.txt", "text/plain", Buffer.alloc(0))
    ).toThrow(/Empty files/i);
  });

  it("rejects executable and active-content extensions", () => {
    expect(() =>
      validateUploadedFile("malware.exe", "application/octet-stream", Buffer.from("MZ1234"))
    ).toThrow(/not permitted/i);

    expect(() =>
      validateUploadedFile("xss.svg", "image/svg+xml", Buffer.from("<svg></svg>"))
    ).toThrow(/not permitted/i);
  });

  it("detects MIME-type spoofing via magic bytes", () => {
    const fakePdf = Buffer.from("<html><script>alert(1)</script></html>");
    expect(() =>
      validateUploadedFile("report.pdf", "application/pdf", fakePdf)
    ).toThrow(/signature does not match/i);
  });

  it("accepts valid PDF magic bytes and sanitises path traversal filenames", () => {
    const validPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n");
    const result = validateUploadedFile(
      "../../etc/passwd/secret.pdf",
      "application/pdf",
      validPdf
    );
    expect(result.safeOriginalFilename).toBe("secret.pdf");
    expect(result.mimeType).toBe("application/pdf");
  });

  it("sanitises dangerous path traversal names", () => {
    expect(sanitiseFilename("../../../../evil.txt")).toBe("evil.txt");
    expect(sanitiseFilename("..")).toBe("untitled");
  });

  it("encrypts and decrypts with AES-256-GCM and detects tampering", () => {
    const plaintext = Buffer.from("Confidential board memo");
    const encrypted = encryptFileBuffer(plaintext);
    const decrypted = decryptFileBuffer(
      encrypted.ciphertext,
      encrypted.ivHex,
      encrypted.tagHex
    );
    expect(decrypted.toString("utf8")).toBe("Confidential board memo");

    // Tamper with ciphertext
    const tampered = Buffer.from(encrypted.ciphertext);
    tampered[0] = (tampered[0] ?? 0) ^ 0xff;
    expect(() =>
      decryptFileBuffer(tampered, encrypted.ivHex, encrypted.tagHex)
    ).toThrow();
  });

  it("rejects mass-assignment role field in registration schema", () => {
    const parsed = registerSchema.safeParse({
      name: "Attacker",
      email: "attacker@example.com",
      password: "StrongPassword123!",
      role: "ADMIN",
    });
    expect(parsed.success).toBe(false);
  });
});
