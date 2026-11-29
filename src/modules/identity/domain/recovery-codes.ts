/** Unambiguous alphabet (no 0/O, 1/I/L) so codes survive being read aloud or handwritten. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const RECOVERY_CODE_COUNT = 10;
const GROUP_LENGTH = 5;

/** Generates single-use MFA recovery codes formatted as `XXXXX-XXXXX` (about 50 bits each). */
export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const codes = new Set<string>();
  while (codes.size < count) {
    const bytes = crypto.getRandomValues(new Uint8Array(GROUP_LENGTH * 2));
    // 256 is not a multiple of 31; rejecting high bytes keeps the distribution uniform.
    if (bytes.some((byte) => byte >= 248)) continue;
    const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
    codes.add(`${chars.slice(0, GROUP_LENGTH)}-${chars.slice(GROUP_LENGTH)}`);
  }
  return [...codes];
}

export function normalizeRecoveryCode(code: string): string {
  return code.trim().toUpperCase().replace(/[\s-]/g, "");
}

/** SHA-256 hex of the normalized code; only hashes are stored. */
export async function hashRecoveryCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalizeRecoveryCode(code)));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
