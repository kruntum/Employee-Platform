import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../../lib/env";

interface MemoryStoredObject {
  body: Buffer;
  contentType: string;
}

const memoryStore = new Map<string, MemoryStoredObject>();

function useMemoryBackend(): boolean {
  return env.NODE_ENV === "test" && process.env.MINIO_USE_MEMORY !== "false";
}

let s3ClientInstance: S3Client | null = null;
let bucketEnsured = false;

function getS3Client(): S3Client {
  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: env.MINIO_REGION,
      endpoint: env.MINIO_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.MINIO_ACCESS_KEY,
        secretAccessKey: env.MINIO_SECRET_KEY,
      },
    });
  }
  return s3ClientInstance;
}

export async function ensurePrivateBucket(
  bucket: string = env.MINIO_BUCKET
): Promise<void> {
  if (useMemoryBackend()) return;
  if (bucketEnsured && bucket === env.MINIO_BUCKET) return;

  const client = getS3Client();
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    // Create private bucket (MinIO defaults to private with no anonymous access)
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }
  if (bucket === env.MINIO_BUCKET) {
    bucketEnsured = true;
  }
}

export async function putPrivateObject(params: {
  bucket: string;
  objectKey: string;
  body: Buffer;
  contentType: string;
  sha256: string;
}): Promise<void> {
  if (useMemoryBackend()) {
    memoryStore.set(`${params.bucket}/${params.objectKey}`, {
      body: Buffer.from(params.body),
      contentType: params.contentType,
    });
    return;
  }

  await ensurePrivateBucket(params.bucket);
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: params.bucket,
      Key: params.objectKey,
      Body: params.body,
      ContentType: params.contentType,
      Metadata: {
        sha256: params.sha256,
      },
    })
  );
}

export async function getPrivateObject(params: {
  bucket: string;
  objectKey: string;
}): Promise<{ body: Uint8Array; contentType: string } | null> {
  if (useMemoryBackend()) {
    const found = memoryStore.get(`${params.bucket}/${params.objectKey}`);
    if (!found) return null;
    return { body: new Uint8Array(found.body), contentType: found.contentType };
  }

  const client = getS3Client();
  try {
    const res = await client.send(
      new GetObjectCommand({
        Bucket: params.bucket,
        Key: params.objectKey,
      })
    );
    if (!res.Body) return null;
    const bytes = await res.Body.transformToByteArray();
    return {
      body: bytes,
      contentType: res.ContentType ?? "application/octet-stream",
    };
  } catch {
    return null;
  }
}

export async function deletePrivateObjectBestEffort(params: {
  bucket: string;
  objectKey: string;
}): Promise<void> {
  if (useMemoryBackend()) {
    memoryStore.delete(`${params.bucket}/${params.objectKey}`);
    return;
  }
  try {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: params.bucket,
        Key: params.objectKey,
      })
    );
  } catch {
    // Best-effort cleanup on aborted transaction only
  }
}
