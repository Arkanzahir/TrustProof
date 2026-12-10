import canonicalize from "canonicalize";

const enc = new TextEncoder();
export const toB64 = (value: ArrayBuffer | Uint8Array) => {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const fromB64 = (value: string) => {
  if (!/^[A-Za-z0-9_-]*$/.test(value) || value.length % 4 === 1) throw new Error("Format base64url tidak valid.");
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4));
  const result = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  if (toB64(result) !== value) throw new Error("Encoding byte tidak canonical.");
  return result;
};
export const bytes = (value: unknown) => {
  const text = canonicalize(value);
  if (text === undefined) throw new Error("Data tidak dapat dicanonicalize.");
  return enc.encode(text);
};
export const digest = async (data: BufferSource) => toB64(await crypto.subtle.digest("SHA-256", data));
export const fingerprint = async (key: JsonWebKey) => digest(bytes({ crv: key.crv, kty: key.kty, x: key.x, y: key.y }));
export const randomId = () => crypto.randomUUID();
export const randomToken = () => toB64(crypto.getRandomValues(new Uint8Array(32)));

async function validatePublicJwk(jwk: JsonWebKey, role: "signing" | "encryption") {
  if (!jwk || typeof jwk !== "object" || Array.isArray(jwk)) throw new Error("Public key tidak valid.");
  const expected = ["crv","ext","key_ops","kty","x","y"];
  const actual = Object.keys(jwk).sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index]) ||
      jwk.kty !== "EC" || jwk.crv !== "P-256" || jwk.ext !== true ||
      typeof jwk.x !== "string" || typeof jwk.y !== "string" || !Array.isArray(jwk.key_ops)) throw new Error("Public key tidak valid.");
  const usages = role === "signing" ? ["verify"] : [];
  if (JSON.stringify(jwk.key_ops) !== JSON.stringify(usages) || fromB64(jwk.x).byteLength !== 32 || fromB64(jwk.y).byteLength !== 32) throw new Error("Public key tidak valid.");
  const algorithm = role === "signing" ? { name: "ECDSA", namedCurve: "P-256" } : { name: "ECDH", namedCurve: "P-256" };
  const keyUsages: KeyUsage[] = role === "signing" ? ["verify"] : [];
  await crypto.subtle.importKey("jwk", jwk, algorithm, true, keyUsages);
}

export type Person = { id: string; name: string; signingPublic: JsonWebKey; encryptionPublic: JsonWebKey; signingKid: string; encryptionKid: string; createdAt: string };
type StoredPerson = Person & { signingPrivate: CryptoKey; encryptionPrivate: CryptoKey };
const DB = "trustproof-keys-v1";
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("people", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function transaction<T>(operation: (store: IDBObjectStore, resolve: (v: T) => void, reject: (e: unknown) => void) => void) {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction("people", "readwrite");
    operation(tx.objectStore("people"), resolve, reject);
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function listPeople(): Promise<Person[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction("people", "readonly").objectStore("people").getAll();
    request.onsuccess = () => { db.close(); resolve(request.result.map((p: StoredPerson) => ({ id:p.id,name:p.name,signingPublic:p.signingPublic,encryptionPublic:p.encryptionPublic,signingKid:p.signingKid,encryptionKid:p.encryptionKid,createdAt:p.createdAt }))); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
async function getStored(id: string): Promise<StoredPerson | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction("people", "readonly").objectStore("people").get(id);
    request.onsuccess = () => { db.close(); resolve(request.result); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
export async function createPerson(name: string, identityId = randomId()): Promise<Person> {
  const normalized = name.trim().slice(0, 60);
  if (!normalized) throw new Error("Nama diperlukan.");
  const signing = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const encryption = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  const signingPublic = await crypto.subtle.exportKey("jwk", signing.publicKey);
  const encryptionPublic = await crypto.subtle.exportKey("jwk", encryption.publicKey);
  const person: StoredPerson = { id: identityId, name: normalized, signingPublic, encryptionPublic, signingPrivate: signing.privateKey, encryptionPrivate: encryption.privateKey, signingKid: await fingerprint(signingPublic), encryptionKid: await fingerprint(encryptionPublic), createdAt: new Date().toISOString() };
  await transaction<void>((store, resolve, reject) => { const r=store.add(person); r.onsuccess=()=>resolve(); r.onerror=()=>reject(r.error); });
  return { id:person.id,name:person.name,signingPublic:person.signingPublic,encryptionPublic:person.encryptionPublic,signingKid:person.signingKid,encryptionKid:person.encryptionKid,createdAt:person.createdAt };
}
export async function sign(personId: string, data: BufferSource): Promise<string> {
  const person = await getStored(personId);
  if (!person) throw new Error("Kunci pengguna tidak tersedia pada perangkat ini.");
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, person.signingPrivate, data);
  return toB64(signature);
}
export async function encryptForBoth(ownerId: string, borrowerId: string, header: object, plaintext: Uint8Array) {
  const owner = await getStored(ownerId), borrower = await getStored(borrowerId);
  if (!owner || !borrower || owner.id === borrower.id) throw new Error("Diperlukan dua pengguna berbeda.");
  return encryptForPublic(ownerId, borrower.encryptionPublic, header, plaintext);
}
export async function encryptForPublic(ownerId: string, borrowerPublicJwk: JsonWebKey, header: object, plaintext: Uint8Array) {
  const owner = await getStored(ownerId);
  if (!owner) throw new Error("Kunci pemilik tidak ditemukan pada perangkat ini.");
  const publicKey = await crypto.subtle.importKey("jwk", borrowerPublicJwk, { name: "ECDH", namedCurve: "P-256" }, true, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: publicKey }, owner.encryptionPrivate, 256);
  const hkdf = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const aad = bytes(header);
  const info = new Uint8Array([...enc.encode("TrustProof/loan/aes256gcm/v1"), 0, ...new Uint8Array(await crypto.subtle.digest("SHA-256", aad))]);
  const key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt, info }, hkdf, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource, additionalData: aad as BufferSource, tagLength: 128 }, key, plaintext as BufferSource);
  return { suite: "ECDH-P256-HKDF-SHA256-A256GCM", salt: toB64(salt), iv: toB64(iv), tagLength: 128, ciphertext: toB64(ciphertext) };
}
export async function decryptAs(personId: string, otherPublicJwk: JsonWebKey, header: object, encryption: { salt: string; iv: string; ciphertext: string; tagLength: number }) {
  const person = await getStored(personId);
  if (!person) throw new Error("Kunci perangkat tidak ditemukan. Private key tidak dapat dipulihkan dari server.");
  const publicKey = await crypto.subtle.importKey("jwk", otherPublicJwk, { name: "ECDH", namedCurve: "P-256" }, true, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: publicKey }, person.encryptionPrivate, 256);
  const hkdf = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  const aad = bytes(header);
  const info = new Uint8Array([...enc.encode("TrustProof/loan/aes256gcm/v1"), 0, ...new Uint8Array(await crypto.subtle.digest("SHA-256", aad))]);
  const key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: fromB64(encryption.salt), info }, hkdf, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(encryption.iv) as BufferSource, additionalData: aad as BufferSource, tagLength: encryption.tagLength }, key, fromB64(encryption.ciphertext) as BufferSource);
  return new Uint8Array(plaintext);
}

export type PartySnapshot = { userId:string; signingKid:string; encryptionKid:string; signingPublicJwk:JsonWebKey; encryptionPublicJwk:JsonWebKey };
export type Header = { schema:string; purpose:string; agreementId:string; version:number; replacesAgreementId:string|null; createdAt:string; signatureAlgorithm:string; canonicalization:string; owner:PartySnapshot; borrower:PartySnapshot };
export type Payload = { header: Header; encryption: { suite: string; salt: string; iv: string; tagLength: number; ciphertext: string } };
export type Signature = { role: "owner" | "borrower"; userId: string; signingKid: string; signature: string };
export type Proof = { format: "trustproof.proof.v1"; payload: Payload; payloadHash: string; signatures: Signature[]; receipts: { role: string; receivedAt: string }[] };
export async function verifyProof(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Format proof tidak valid.");
  const serialized = JSON.stringify(input);
  if (new TextEncoder().encode(serialized).byteLength > 131072) throw new Error("Batas bukti 128 KB terlampaui.");
  const proof = input as Proof;
  const hasExactKeys = (value: object, keys: string[]) => {
    const actual = Object.keys(value).sort();
    return actual.length === keys.length && actual.every((key, index) => key === [...keys].sort()[index]);
  };
  if (proof.format !== "trustproof.proof.v1" || !hasExactKeys(proof, ["format","payload","payloadHash","signatures","receipts"]) ||
      !proof.payload || !hasExactKeys(proof.payload, ["header","encryption"]) || !Array.isArray(proof.signatures) ||
      proof.signatures.length > 2 || !Array.isArray(proof.receipts)) throw new Error("Format proof tidak didukung.");
  const canonical = bytes(proof.payload);
  const hash = await digest(canonical);
  if (hash !== proof.payloadHash) throw new Error("Hash payload tidak cocok.");
  const header = proof.payload.header;
  if (!hasExactKeys(header, ["schema","purpose","agreementId","version","replacesAgreementId","createdAt","signatureAlgorithm","canonicalization","owner","borrower"]) ||
      header.schema !== "trustproof.agreement.v1" || header.purpose !== "loan-agreement" || header.version !== 1 ||
      header.signatureAlgorithm !== "ECDSA-P256-SHA256" || header.canonicalization !== "RFC8785" ||
      !header.owner || !header.borrower || header.owner.userId === header.borrower.userId ||
      !hasExactKeys(proof.payload.encryption, ["suite","salt","iv","tagLength","ciphertext"]) ||
      proof.payload.encryption.suite !== "ECDH-P256-HKDF-SHA256-A256GCM" || proof.payload.encryption.tagLength !== 128 ||
      fromB64(proof.payload.encryption.salt).byteLength !== 32 || fromB64(proof.payload.encryption.iv).byteLength !== 12 ||
      fromB64(proof.payload.encryption.ciphertext).byteLength < 16) throw new Error("Header atau encrypted envelope tidak valid.");
  const parties = [header.owner, header.borrower];
  for (const party of parties) {
    if (!hasExactKeys(party, ["userId","signingKid","encryptionKid","signingPublicJwk","encryptionPublicJwk"]) ||
        typeof party.userId !== "string" || !party.userId || typeof party.signingKid !== "string" || typeof party.encryptionKid !== "string" ||
        !party.signingPublicJwk || !party.encryptionPublicJwk || party.signingKid === party.encryptionKid) throw new Error("Snapshot public key tidak valid.");
    try {
      await validatePublicJwk(party.signingPublicJwk, "signing");
      await validatePublicJwk(party.encryptionPublicJwk, "encryption");
      if (await fingerprint(party.signingPublicJwk) !== party.signingKid || await fingerprint(party.encryptionPublicJwk) !== party.encryptionKid) throw new Error("fingerprint_mismatch");
    } catch {
      throw new Error("Snapshot public key tidak valid.");
    }
  }
  const roles = new Set<string>();
  const rows = await Promise.all(proof.signatures.map(async (signature) => {
    if (!["owner", "borrower"].includes(signature.role) || roles.has(signature.role) ||
        !hasExactKeys(signature, ["role","userId","signingKid","signature"])) return { role: signature.role, valid: false };
    roles.add(signature.role);
    const party = signature.role === "owner" ? header.owner : header.borrower;
    if (signature.userId !== party.userId || signature.signingKid !== party.signingKid) return { role: signature.role, valid: false };
    try {
      const signatureBytes = fromB64(signature.signature);
      if (signatureBytes.byteLength !== 64) return { role: signature.role, valid: false };
      const key = await crypto.subtle.importKey("jwk", party.signingPublicJwk, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
      return { role: signature.role, valid: await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, signatureBytes, canonical) };
    } catch { return { role: signature.role, valid: false }; }
  }));
  return { hash, rows, complete: rows.length === 2 && rows.every((row) => row.valid), payload: proof.payload };
}
