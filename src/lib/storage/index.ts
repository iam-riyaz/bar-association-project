export type StorageVisibility = "public" | "private";

export interface UploadFileInput {
  key: string;
  contentType: string;
  body: Buffer;
  visibility: StorageVisibility;
}

export interface StoredFileResult {
  key: string;
  visibility: StorageVisibility;
  sizeBytes: number;
  contentType: string;
}

/**
 * Provider-agnostic storage abstraction.
 * Supports local filesystem storage in development and S3-compatible object storage
 * (AWS S3 / Cloudflare R2 / MinIO) in production, with signed URL generation for private files.
 */
export interface StorageProvider {
  upload(input: UploadFileInput): Promise<StoredFileResult>;
  delete(key: string, visibility: StorageVisibility): Promise<void>;
  getAccessUrl(key: string, visibility: StorageVisibility, expiresInSeconds?: number): Promise<string>;
}
