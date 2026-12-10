import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import canonicalize from "canonicalize";

const executablePath = process.env.PLAYWRIGHT_BROWSER ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({ headless: true, executablePath });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await page.goto(process.env.TRUSTPROOF_URL ?? "http://localhost:3000", { waitUntil: "networkidle" });
await page.getByText("Memuat kunci lokal…").waitFor({ state: "hidden" });

async function addIdentity(name) {
  await page.getByRole("button", { name: "Tambah identitas" }).click();
  await page.getByLabel("Nama tampilan").fill(name);
  await page.getByRole("button", { name: "Buat kunci", exact: true }).click();
  await page.getByText("Identitas kriptografi berhasil dibuat di browser ini.").waitFor();
}
await addIdentity("Pemilik Demo");
await addIdentity("Peminjam Demo");
await page.reload({ waitUntil: "networkidle" });
assert.equal(await page.locator(".key-status").count(), 0);
await page.getByRole("button", { name: "Kunci & identitas" }).click();
await page.getByRole("heading", { name: "Pemilik Demo" }).waitFor();
assert.equal(await page.locator(".key-status").count(), 2);
await page.getByRole("button", { name: "Perjanjian", exact: true }).click();

await page.getByRole("button", { name: "Buat perjanjian" }).first().click();
await page.getByLabel("Barang yang dipinjam").fill("Kamera Uji TrustProof");
assert.equal(await page.getByRole("button", { name: /Kunci versi & tanda tangan pemilik/ }).isDisabled(), true);
await page.getByLabel(/Saya telah membaca preview/).check();
await page.getByRole("button", { name: /Kunci versi & tanda tangan pemilik/ }).click();
await page.getByRole("heading", { name: "Kesepakatan peminjaman" }).waitFor();
await page.getByRole("button", { name: /Tinjau & tanda tangani/ }).click();
await page.getByRole("heading", { name: "Periksa isi kesepakatan" }).waitFor();
await page.getByRole("heading", { name: "Peminjaman Kamera Uji TrustProof" }).waitFor();
const consent = page.getByLabel(/Saya telah membaca isi di atas/);
await consent.waitFor();
assert.equal(await page.getByRole("button", { name: /Setujui & tanda tangani/ }).isDisabled(), true);
await consent.check();
await page.getByRole("button", { name: /Setujui & tanda tangani/ }).click();
await page.getByText("Tanda tangan peminjam valid. Dua signature dapat diverifikasi.").waitFor();

const downloadEvent = page.waitForEvent("download");
await page.getByRole("button", { name: "Ekspor proof JSON" }).click();
const download = await downloadEvent;
const proofFile = await download.path();
const proofBytes = await readFile(proofFile);
const proof = JSON.parse(proofBytes.toString("utf8"));
assert.equal(proof.signatures.length, 2);
await page.locator(".details-dialog .close-button").click();
await page.getByRole("button", { name: "Verifikasi", exact: true }).click();
await page.locator('input[type="file"]').setInputFiles({ name: "agreement.json", mimeType: "application/json", buffer: proofBytes });
await page.getByText("Proof valid · 2/2").waitFor();
await page.getByRole("button", { name: /Uji perubahan salinan/ }).click();
await page.getByText(/Salinan dimodifikasi/).waitFor();
assert.equal(await page.getByText("Proof belum lengkap atau tidak valid").count(), 1);
const privateJwkProof = structuredClone(proof);
privateJwkProof.payload.header.owner.signingPublicJwk.d = "THIS-IS-A-TEST-ONLY-PRIVATE-FIELD";
privateJwkProof.payloadHash = createHash("sha256").update(canonicalize(privateJwkProof.payload)).digest("base64url");
const privateJwkBytes = Buffer.from(JSON.stringify(privateJwkProof));
await page.locator('input[type="file"]').setInputFiles({ name: "private-field.json", mimeType: "application/json", buffer: privateJwkBytes });
await page.getByText("Snapshot public key tidak valid.").waitFor();

const authPage = await browser.newPage();
await authPage.goto(new URL("/login", process.env.TRUSTPROOF_URL ?? "http://localhost:3000").toString(), { waitUntil: "networkidle" });
const configMissing = await authPage.getByText("Supabase belum terhubung.").count() > 0;
if (configMissing) await authPage.getByText("Supabase belum terhubung.").waitFor();
else {
  await authPage.getByRole("heading", { name: "Selamat datang kembali" }).waitFor();
  await authPage.getByLabel("Email").waitFor();
}
const registrationResponse = await authPage.request.post(new URL("/api/keys/register/challenge", process.env.TRUSTPROOF_URL ?? "http://localhost:3000").toString(), {
  data: {}, headers: { Origin: new URL(process.env.TRUSTPROOF_URL ?? "http://localhost:3000").origin },
});
assert.equal(registrationResponse.status(), configMissing ? 503 : 401, "Key registration must require Supabase configuration and an authenticated session");
await authPage.goto(new URL("/onboarding/keys", process.env.TRUSTPROOF_URL ?? "http://localhost:3000").toString(), { waitUntil: "networkidle" });
await authPage.getByRole("heading", { name: configMissing ? "Project belum siap" : "Selamat datang kembali" }).waitFor();
await authPage.setViewportSize({ width: 390, height: 844 });
assert.equal(await authPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, "Auth page must not overflow on mobile");
await authPage.close();

await page.setViewportSize({ width: 390, height: 844 });
const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
assert.equal(mobileOverflow, false, "Mobile layout must not overflow horizontally");
assert.deepEqual(errors, [], "Browser must not report uncaught page errors");
await browser.close();
console.log("PASS: dual ECDSA signatures, local proof verification, tamper detection, mobile viewport, no uncaught browser errors.");
