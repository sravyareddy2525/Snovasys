import crypto from "node:crypto";
import { getEnv } from "@/lib/env";

function getEncryptionKey(): Buffer {
  const { FILE_ENCRYPTION_KEY } = getEnv();
  return Buffer.from(FILE_ENCRYPTION_KEY, "hex");
}

export interface EncryptedBlob {
  ciphertext: Buffer;
  ivHex: string;
  tagHex: string;
  plaintextSha256: string;
}

/**
 * Encrypts file bytes using AES-256-GCM with a unique 96-bit random IV.
 */
export function encryptFileBuffer(plaintext: Buffer): EncryptedBlob {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const plaintextSha256 = crypto
    .createHash("sha256")
    .update(plaintext)
    .digest("hex");

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    ciphertext,
    ivHex: iv.toString("hex"),
    tagHex: tag.toString("hex"),
    plaintextSha256,
  };
}

/**
 * Decrypts file bytes using AES-256-GCM and verifies the authentication tag.
 */
export function decryptFileBuffer(
  ciphertext: Buffer,
  ivHex: string,
  tagHex: string
): Buffer {
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
