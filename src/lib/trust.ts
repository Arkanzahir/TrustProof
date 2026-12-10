"use client";

const STORAGE_KEY = "trustproof-fingerprint-pins-v1";
type Pin = { signingKid: string; encryptionKid: string; pinnedAt: string };

function readPins(): Record<string, Pin> {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, Pin>; }
  catch { return {}; }
}

export function pinParticipant(userId: string, signingKid: string, encryptionKid: string) {
  const pins = readPins();
  pins[userId] = { signingKid, encryptionKid, pinnedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pins));
}

export function matchesPinnedParticipant(userId: string, signingKid: string, encryptionKid: string) {
  const pin = readPins()[userId];
  return Boolean(pin && pin.signingKid === signingKid && pin.encryptionKid === encryptionKid);
}
