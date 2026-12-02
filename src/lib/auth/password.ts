import { randomBytes, scryptSync, timingSafeEqual, createHash } from "crypto";

const KEY_LENGTH = 64;

/**
 * Hashes a password with a cryptographically secure 16-byte random salt using Node's scrypt.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${derivedKey}`;
}

/**
 * Constant-time password verification against a stored salt:hash value.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derivedBuffer = scryptSync(password, salt, KEY_LENGTH);
  const keyBuffer = Buffer.from(keyHex, "hex");
  if (derivedBuffer.length !== keyBuffer.length) return false;

  return timingSafeEqual(derivedBuffer, keyBuffer);
}

/**
 * Generates a high-entropy opaque token (URL-safe) for sessions, resets, and QR verification.
 */
export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Computes a deterministic SHA-256 hex digest for safely storing opaque tokens in the database.
 */
export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}
