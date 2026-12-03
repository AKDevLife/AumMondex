// RFC 6238 TOTP (SHA-1, 30 s, 6 digits) + Supabase MFA helper. Node-only (node:crypto). Shared by scripts and tests.
import { createHmac } from 'node:crypto';

export function totp(base32, now = Date.now()) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/[\s=]/g, '').toUpperCase()) { const v = alpha.indexOf(c); if (v < 0) throw new Error('bad TOTP secret'); bits += v.toString(2).padStart(5, '0'); }
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const h = createHmac('sha1', key).update(ctr).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

/** Raise a signed-in supabase-js session to aal2 with the user's verified TOTP factor. */
export async function verifyMfa(client, secret) {
  const { data, error } = await client.auth.mfa.listFactors();
  if (error) throw new Error(`MFA listFactors: ${error.message}`);
  const factor = data.totp.find((f) => f.status === 'verified');
  if (!factor) throw new Error('MFA: no verified TOTP factor (run scripts/it-mfa-enroll.mjs)');
  const { error: vErr } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(secret) });
  if (vErr) throw new Error(`MFA verify: ${vErr.message}`);
}
