import "server-only";
import canonicalize from "canonicalize";
import { bytes, digest, fromB64, toB64 } from "@/lib/crypto";
import { hasExactKeys } from "@/lib/server/request";
import { thumbprint, validatePublicKey, type PublicP256Jwk } from "@/lib/server/keys";

export type AgreementPayload = {
  header: {
    schema: string; purpose: string; agreementId: string; version: number; replacesAgreementId: string | null;
    createdAt: string; signatureAlgorithm: string; canonicalization: string;
    owner: { userId: string; signingKid: string; encryptionKid: string; signingPublicJwk: PublicP256Jwk; encryptionPublicJwk: PublicP256Jwk };
    borrower: { userId: string; signingKid: string; encryptionKid: string; signingPublicJwk: PublicP256Jwk; encryptionPublicJwk: PublicP256Jwk };
  };
  encryption: { suite: string; salt: string; iv: string; tagLength: number; ciphertext: string };
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function validateAgreementPayload(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !hasExactKeys(value, ["header", "encryption"])) throw new Error("invalid_payload");
  const payload = value as Record<string, unknown>;
  const headerValue = payload.header;
  const encryptionValue = payload.encryption;
  if (!headerValue || typeof headerValue !== "object" || Array.isArray(headerValue) ||
      !hasExactKeys(headerValue, ["schema", "purpose", "agreementId", "version", "replacesAgreementId", "createdAt", "signatureAlgorithm", "canonicalization", "owner", "borrower"])) throw new Error("invalid_header");
  if (!encryptionValue || typeof encryptionValue !== "object" || Array.isArray(encryptionValue) ||
      !hasExactKeys(encryptionValue, ["suite", "salt", "iv", "tagLength", "ciphertext"])) throw new Error("invalid_encryption");

  const header = headerValue as Record<string, unknown>;
  const encryption = encryptionValue as Record<string, unknown>;
  if (header.schema !== "trustproof.agreement.v1" || header.purpose !== "loan-agreement" || header.version !== 1 ||
      typeof header.agreementId !== "string" || !uuid.test(header.agreementId) ||
      !(header.replacesAgreementId === null || typeof header.replacesAgreementId === "string" && uuid.test(header.replacesAgreementId)) ||
      typeof header.createdAt !== "string" || new Date(header.createdAt).toISOString() !== header.createdAt ||
      header.signatureAlgorithm !== "ECDSA-P256-SHA256" || header.canonicalization !== "RFC8785") throw new Error("invalid_header_values");
  for (const role of ["owner", "borrower"] as const) {
    const partyValue = header[role];
    if (!partyValue || typeof partyValue !== "object" || Array.isArray(partyValue) ||
        !hasExactKeys(partyValue, ["userId", "signingKid", "encryptionKid", "signingPublicJwk", "encryptionPublicJwk"])) throw new Error("invalid_party");
    const party = partyValue as Record<string, unknown>;
    if (typeof party.userId !== "string" || !uuid.test(party.userId) ||
        typeof party.signingKid !== "string" || typeof party.encryptionKid !== "string" || party.signingKid === party.encryptionKid) throw new Error("invalid_party");
    const signingPublicJwk = await validatePublicKey(party.signingPublicJwk, "signing");
    const encryptionPublicJwk = await validatePublicKey(party.encryptionPublicJwk, "encryption");
    if (await thumbprint(signingPublicJwk) !== party.signingKid || await thumbprint(encryptionPublicJwk) !== party.encryptionKid) throw new Error("invalid_party_fingerprint");
  }
  const owner = header.owner as Record<string, unknown>;
  const borrower = header.borrower as Record<string, unknown>;
  if (owner.userId === borrower.userId) throw new Error("same_participant");
  if (encryption.suite !== "ECDH-P256-HKDF-SHA256-A256GCM" || encryption.tagLength !== 128 ||
      typeof encryption.salt !== "string" || typeof encryption.iv !== "string" || typeof encryption.ciphertext !== "string") throw new Error("invalid_envelope");
  if (fromB64(encryption.salt).byteLength !== 32 || fromB64(encryption.iv).byteLength !== 12) throw new Error("invalid_envelope");
  const ciphertext = fromB64(encryption.ciphertext);
  if (ciphertext.byteLength < 16 || ciphertext.byteLength > 49152) throw new Error("invalid_envelope");

  const canonicalPayload = canonicalize(value);
  if (!canonicalPayload || new TextEncoder().encode(canonicalPayload).byteLength > 65536) throw new Error("payload_too_large");
  return { payload: value as AgreementPayload, canonicalPayload, payloadHash: await digest(bytes(value)) };
}

export async function matchesRegistrySnapshot(payload: AgreementPayload, signingRows: Record<string, unknown>[]) {
  if (signingRows.length !== 2) return false;
  for (const role of ["owner", "borrower"] as const) {
    const party = payload.header[role];
    const row = signingRows.find((item) => item.user_id === party.userId);
    if (!row || row.signing_kid !== party.signingKid || row.encryption_kid !== party.encryptionKid ||
        await thumbprint(await validatePublicKey(row.signing_public_jwk, "signing")) !== party.signingKid ||
        await thumbprint(await validatePublicKey(row.encryption_public_jwk, "encryption")) !== party.encryptionKid) return false;
  }
  return true;
}

export function isValidSignature(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try { return fromB64(value).byteLength === 64; } catch { return false; }
}

export function databaseSignatureToB64(value: unknown) {
  if (typeof value !== "string") throw new Error("signature_storage_invalid");
  const hex = value.startsWith("\\x") ? value.slice(2) : value;
  if (!/^[a-f0-9]{128}$/i.test(hex)) throw new Error("signature_storage_invalid");
  return toB64(Buffer.from(hex, "hex"));
}
