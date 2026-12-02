import { createReadStream } from "fs";
import { mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import { Readable } from "stream";
import path from "path";
import { randomUUID } from "crypto";
import { AppError } from "@/lib/api/response";
import type { StorageProvider, StorageVisibility, StoredFileResult, UploadFileInput } from "./index";

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates binary magic bytes to prevent MIME-spoofing and executable uploads.
 */
export function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;

  switch (mimeType) {
    case "application/pdf":
      // %PDF- (0x25 0x50 0x44 0x46 0x2D)
      return (
        buffer[0] === 0x25 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x44 &&
        buffer[3] === 0x46 &&
        buffer[4] === 0x2d
      );
    case "image/png":
      // \x89PNG\r\n\x1a\n
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/jpeg":
      // 0xFF 0xD8 0xFF
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/webp":
      // RIFF at 0..3 and WEBP at 8..11
      return (
        buffer[0] === 0x52 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x46 &&
        buffer[8] === 0x57 &&
        buffer[9] === 0x45 &&
        buffer[10] === 0x42 &&
        buffer[11] === 0x50
      );
    default:
      return false;
  }
}

function sanitizeExtension(fileName: string, mimeType: string): string {
  const ext = path.extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, "");
  if (ext && ext.length <= 6) return ext;
  if (mimeType === "application/pdf") return ".pdf";
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  return ".jpg";
}

export function generateStorageKey(folder: string, fileName: string, mimeType: string): string {
  const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const ext = sanitizeExtension(fileName, mimeType);
  return `${safeFolder}/${randomUUID()}${ext}`;
}

export class LocalStorageProvider implements StorageProvider {
  private readonly explicitRootDir?: string;

  constructor(rootDir?: string) {
    this.explicitRootDir = rootDir;
  }

  private resolveSafePath(key: string, visibility: StorageVisibility): string {
    const rootDir = path.resolve(
      process.cwd(),
      this.explicitRootDir ?? process.env.STORAGE_LOCAL_ROOT ?? "./storage"
    );
    const baseDir = path.resolve(rootDir, visibility);
    const fullPath = path.resolve(baseDir, key);
    if (!fullPath.startsWith(baseDir + path.sep)) {
      throw new AppError("INVALID_STORAGE_KEY", "Invalid file storage path.", 400);
    }
    return fullPath;
  }

  async upload(input: UploadFileInput): Promise<StoredFileResult> {
    if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.contentType)) {
      throw new AppError(
        "UNSUPPORTED_FILE_TYPE",
        "Allowed file types are PDF, JPEG, PNG, and WEBP.",
        400
      );
    }
    if (input.body.byteLength === 0 || input.body.byteLength > MAX_UPLOAD_SIZE_BYTES) {
      throw new AppError(
        "INVALID_FILE_SIZE",
        "File must be non-empty and under 5 MB.",
        400
      );
    }
    if (!validateMagicBytes(input.body, input.contentType)) {
      throw new AppError(
        "INVALID_FILE_SIGNATURE",
        "Uploaded file binary signature does not match the declared MIME type format.",
        400
      );
    }

    const targetPath = this.resolveSafePath(input.key, input.visibility);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, input.body);

    return {
      key: input.key,
      visibility: input.visibility,
      sizeBytes: input.body.byteLength,
      contentType: input.contentType,
    };
  }

  async read(key: string, visibility: StorageVisibility): Promise<Buffer> {
    const targetPath = this.resolveSafePath(key, visibility);
    return readFile(targetPath);
  }

  async getStream(
    key: string,
    visibility: StorageVisibility
  ): Promise<{ stream: ReadableStream; sizeBytes: number }> {
    const targetPath = this.resolveSafePath(key, visibility);
    const fileStat = await stat(targetPath);
    const nodeStream = createReadStream(targetPath);
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;
    return { stream: webStream, sizeBytes: fileStat.size };
  }

  async delete(key: string, visibility: StorageVisibility): Promise<void> {
    const targetPath = this.resolveSafePath(key, visibility);
    await unlink(targetPath).catch(() => undefined);
  }

  async getAccessUrl(key: string, visibility: StorageVisibility): Promise<string> {
    if (visibility === "public") {
      return `/api/v1/documents/public/${encodeURIComponent(key)}`;
    }
    return `/api/v1/documents/download?key=${encodeURIComponent(key)}`;
  }
}

export const storageService = new LocalStorageProvider();
