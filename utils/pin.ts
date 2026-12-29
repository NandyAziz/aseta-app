import type { PinConfig } from '@/types';

export const PIN_LENGTH = 6;
export const PIN_ALGO_SHA256 = 'sha256';
export const PIN_ALGO_FNV = 'fnv1a-v1';
export const PIN_DISCLAIMER = 'PIN simulasi lokal — jangan gunakan PIN bank asli';

const PIN_SALT = 'aseta-pin-v1:';

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Deterministic fallback hash used when Web Crypto subtle is unavailable. */
export function fallbackPinHash(input: string): string {
  // Two independent FNV-1a passes give a longer, deterministic digest.
  let first = 0x811c9dc5;
  let second = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    first ^= code;
    first = Math.imul(first, 0x01000193);
    second ^= code + i;
    second = Math.imul(second, 0x01000193);
  }
  return `${(first >>> 0).toString(16).padStart(8, '0')}${(second >>> 0).toString(16).padStart(8, '0')}`;
}

export function hasSubtleCrypto(): boolean {
  try {
    return (
      typeof crypto !== 'undefined' &&
      typeof crypto.subtle !== 'undefined' &&
      crypto.subtle !== null &&
      typeof crypto.subtle.digest === 'function'
    );
  } catch {
    return false;
  }
}

export function sanitizePin(pin: string): string {
  return pin.replace(/\D/g, '').slice(0, PIN_LENGTH);
}

/**
 * Hashes a 6-digit PIN. Uses SHA-256 when available and a deterministic
 * fallback otherwise. When `algo` is supplied (verification), only that
 * algorithm is used so environments never mismatch silently.
 */
export async function hashPin(
  pin: string,
  algo?: string,
): Promise<{ hash: string; algo: string }> {
  const normalized = sanitizePin(pin);
  const payload = `${PIN_SALT}${normalized}`;
  const targetAlgo = algo ?? (hasSubtleCrypto() ? PIN_ALGO_SHA256 : PIN_ALGO_FNV);
  if (targetAlgo === PIN_ALGO_SHA256) {
    if (!hasSubtleCrypto()) {
      throw new Error('SHA-256 hashing is unavailable in this environment.');
    }
    const data = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return { hash: toHex(digest), algo: PIN_ALGO_SHA256 };
  }
  return { hash: fallbackPinHash(payload), algo: PIN_ALGO_FNV };
}

/** Verifies a PIN against a stored config without mutating it. */
export async function verifyPin(pin: string, config: PinConfig | undefined): Promise<boolean> {
  if (!config || config.enabled !== true) return true;
  if (typeof config.hash !== 'string' || config.hash === '') return false;
  try {
    const { hash } = await hashPin(pin, config.algo);
    return hash === config.hash;
  } catch {
    return false;
  }
}

export function isValidPin(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}
