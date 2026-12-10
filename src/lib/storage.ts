"use client";
import type { Proof } from "./crypto";
const KEY="trustproof-proof-v1";
export function loadProofs(): Proof[] {
  try { const raw=localStorage.getItem(KEY); return raw ? JSON.parse(raw) as Proof[] : []; } catch { return []; }
}
export function saveProof(proof: Proof) {
  const all=loadProofs().filter((item)=>item.payload.header.agreementId!==proof.payload.header.agreementId);
  localStorage.setItem(KEY,JSON.stringify([proof,...all]));
}
export function saveProofs(proofs: Proof[]) { localStorage.setItem(KEY,JSON.stringify(proofs)); }
