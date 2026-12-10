import "server-only";
import { bytes, fromB64, toB64 } from "@/lib/crypto";

export type PublicP256Jwk = JsonWebKey & { kty: "EC"; crv: "P-256"; x: string; y: string; ext: true; key_ops: string[] };

export async function validatePublicKey(value: unknown, role: "signing" | "encryption"): Promise<PublicP256Jwk> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_key");
  const jwk = value as Record<string, unknown>;
  const expected = ["crv", "ext", "key_ops", "kty", "x", "y"];
  const actual = Object.keys(jwk).sort();
  if (actual.length !== expected.length || actual.some((key, i) => key !== expected[i]) ||
      jwk.kty !== "EC" || jwk.crv !== "P-256" || jwk.ext !== true ||
      typeof jwk.x !== "string" || typeof jwk.y !== "string" ||
      !Array.isArray(jwk.key_ops) || jwk.key_ops.some((op) => typeof op !== "string")) throw new Error("invalid_key");
  const usages = role === "signing" ? ["verify"] : [];
  if (JSON.stringify(jwk.key_ops) !== JSON.stringify(usages)) throw new Error("invalid_key_usage");
  for (const coordinate of [jwk.x, jwk.y]) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(coordinate) || fromB64(coordinate).byteLength !== 32) throw new Error("invalid_coordinate");
  }
  if (role === "signing") await crypto.subtle.importKey("jwk", value as JsonWebKey, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
  else await crypto.subtle.importKey("jwk", value as JsonWebKey, { name: "ECDH", namedCurve: "P-256" }, true, []);
  return value as PublicP256Jwk;
}

export async function thumbprint(jwk: PublicP256Jwk) {
  const data = bytes({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  return toB64(await crypto.subtle.digest("SHA-256", data));
}

export async function verifyP256Signature(jwk: PublicP256Jwk, signature: string, message: Uint8Array) {
  if (!/^[A-Za-z0-9_-]{86}$/.test(signature)) return false;
  const signatureBytes = fromB64(signature);
  if (signatureBytes.byteLength !== 64) return false;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
  return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signatureBytes, message as BufferSource);
}
