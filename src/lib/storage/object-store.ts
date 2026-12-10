import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

let cachedS3Client: S3Client | null = null;

function isS3Configured(): boolean {
  return Boolean(
    process.env.STORAGE_ENDPOINT &&
      process.env.STORAGE_ACCESS_KEY_ID &&
      process.env.STORAGE_SECRET_ACCESS_KEY &&
      process.env.STORAGE_BUCKET
  );
}

function getS3Client(): S3Client {
  if (!cachedS3Client) {
    cachedS3Client = new S3Client({
      region: process.env.STORAGE_REGION || "auto",
      endpoint: process.env.STORAGE_ENDPOINT!,
      credentials: {
        accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!,
        secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!,
      },
      forcePathStyle: true,
    });
  }
  return cachedS3Client;
}

function getLocalVaultDir(): string {
  // Strictly outside public/ — never served statically
  return path.resolve(process.cwd(), ".vault_blobs");
}

export function generateRandomStorageKey(): string {
  return `vault/${crypto.randomUUID()}/${crypto.randomBytes(16).toString("hex")}.enc`;
}

export async function putEncryptedObject(
  storageKey: string,
  ciphertext: Buffer
): Promise<void> {
  if (isS3Configured()) {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.STORAGE_BUCKET!,
        Key: storageKey,
        Body: ciphertext,
        ContentType: "application/octet-stream",
      })
    );
    return;
  }

  if (process.env.VERCEL === "1") {
    throw new Error(
      "Object storage (STORAGE_ENDPOINT/ACCESS_KEY/SECRET/BUCKET) must be configured in production"
    );
  }

  const fullPath = path.resolve(getLocalVaultDir(), storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, ciphertext);
}

export async function getEncryptedObject(storageKey: string): Promise<Buffer> {
  if (isS3Configured()) {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: process.env.STORAGE_BUCKET!,
        Key: storageKey,
      })
    );
    if (!res.Body) {
      throw new Error("Empty object body from storage");
    }
    const bytes = await res.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  if (process.env.VERCEL === "1") {
    throw new Error("Object storage must be configured in production");
  }

  const fullPath = path.resolve(getLocalVaultDir(), storageKey);
  return fs.readFile(fullPath);
}

export async function deleteEncryptedObject(storageKey: string): Promise<void> {
  if (isS3Configured()) {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.STORAGE_BUCKET!,
        Key: storageKey,
      })
    );
    return;
  }

  const fullPath = path.resolve(getLocalVaultDir(), storageKey);
  await fs.rm(fullPath, { force: true }).catch(() => {});
}
