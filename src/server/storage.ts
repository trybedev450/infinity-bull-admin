import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { UserError } from "@/lib/action";

// Profile photos. Production uses Cloudflare R2 (S3-compatible). Without R2 settings,
// files go to ./uploads, which is for local development only (Vercel's disk is temporary).

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 4 * 1024 * 1024;
const LOCAL_DIR = path.join(process.cwd(), "uploads");

function r2(): { client: S3Client; bucket: string } | null {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) return null;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  });
  return { client, bucket: R2_BUCKET };
}

/** Validates and stores an uploaded photo. Returns its storage key, or null if no file was chosen. */
export async function savePhoto(file: File | null): Promise<string | null> {
  if (!file || file.size === 0) return null;
  const ext = TYPES[file.type];
  if (!ext) throw new UserError("Photo must be a JPG, PNG or WebP image.");
  if (file.size > MAX_BYTES) throw new UserError("Photo must be 4 MB or smaller.");
  const key = `members/${randomUUID()}.${ext}`;
  const body = Buffer.from(await file.arrayBuffer());
  const store = r2();
  if (store) {
    await store.client.send(new PutObjectCommand({ Bucket: store.bucket, Key: key, Body: body, ContentType: file.type }));
  } else if (process.env.VERCEL) {
    throw new UserError("Photo upload is not set up on this server yet. Save the member without a photo.");
  } else {
    await mkdir(path.join(LOCAL_DIR, "members"), { recursive: true });
    await writeFile(path.join(LOCAL_DIR, key), body);
  }
  return key;
}

export async function readPhoto(key: string): Promise<{ body: Uint8Array; contentType: string } | null> {
  if (!/^members\/[0-9a-f-]+\.(jpg|png|webp)$/.test(key)) return null;
  const ext = key.split(".").pop()!;
  const contentType = Object.keys(TYPES).find((t) => TYPES[t] === ext)!;
  const store = r2();
  try {
    if (store) {
      const res = await store.client.send(new GetObjectCommand({ Bucket: store.bucket, Key: key }));
      return { body: await res.Body!.transformToByteArray(), contentType };
    }
    return { body: await readFile(path.join(LOCAL_DIR, key)), contentType };
  } catch {
    return null;
  }
}
