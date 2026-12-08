const VALID_AUTO_MINUTES = new Set([0, 5, 15, -1]);

export function isValidFourDigitPin(pin: unknown): pin is string {
  return typeof pin === "string" && /^\d{4}$/.test(pin);
}

export function normalizeAutoMinutes(val: unknown): number {
  if (typeof val === "number" && VALID_AUTO_MINUTES.has(val)) {
    return val;
  }
  return 0;
}

export function generateSaltHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashWithSalt(value: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${value}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function normalizeRecoveryPhrase(phrase: unknown): string {
  if (typeof phrase !== "string") return "";
  return phrase.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function verifyStoredPin(
  pin: string,
  storedHash: string | null | undefined,
  storedSalt: string | null | undefined
): Promise<boolean> {
  if (!storedHash || !isValidFourDigitPin(pin)) return false;
  if (storedSalt) {
    const candidate = await hashWithSalt(pin, storedSalt);
    return candidate === storedHash;
  }
  // Legacy unsalted SHA-256 fallback if a pre-migration PIN existed
  const legacyDigest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(pin)
  );
  const legacyHex = Array.from(new Uint8Array(legacyDigest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return legacyHex === storedHash;
}
