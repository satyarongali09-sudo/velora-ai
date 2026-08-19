import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

import type { GmailOAuthTokens } from "./types.ts";

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";

function getEncryptionKey() {
  const value = process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY?.trim();
  if (!value) {
    throw new Error("Integration token encryption is not configured.");
  }

  const key = Buffer.from(value, "base64");
  if (key.length !== 32) {
    throw new Error("Integration token encryption key must be a 32-byte base64 value.");
  }

  return key;
}

export function isGmailTokenEncryptionConfigured() {
  try {
    getEncryptionKey();
    return true;
  } catch {
    return false;
  }
}

export function sealGmailCredential(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  return [
    VERSION,
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function unsealGmailCredential(value: string) {
  const [version, ivValue, tagValue, encryptedValue, ...unexpected] = value.split(".");
  if (
    version !== VERSION ||
    !ivValue ||
    !tagValue ||
    !encryptedValue ||
    unexpected.length
  ) {
    throw new Error("Stored Gmail credentials are invalid.");
  }

  try {
    const decipher = createDecipheriv(
      ALGORITHM,
      getEncryptionKey(),
      Buffer.from(ivValue, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedValue, "base64url")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    throw new Error("Stored Gmail credentials could not be read.");
  }
}

export function sealGmailTokens(tokens: GmailOAuthTokens) {
  return sealGmailCredential(JSON.stringify(tokens));
}

export function unsealGmailTokens(value: string): GmailOAuthTokens {
  try {
    const parsed = JSON.parse(unsealGmailCredential(value)) as GmailOAuthTokens;
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.expiresAt) {
      throw new Error("Stored Gmail credentials are incomplete.");
    }

    return parsed;
  } catch {
    throw new Error("Stored Gmail credentials could not be read.");
  }
}
