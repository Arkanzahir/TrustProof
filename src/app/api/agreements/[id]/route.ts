import { NextResponse, type NextRequest } from "next/server";
import { toB64 } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { validateAgreementPayload } from "@/lib/server/agreement";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function signatureToB64(value: string) {
  const hex = value.startsWith("\\x") ? value.slice(2) : value;
  if (!/^[a-f0-9]{128}$/i.test(hex)) throw new Error("signature_storage_invalid");
  return toB64(Buffer.from(hex, "hex"));
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  const { id } = await context.params;
  if (!uuid.test(id)) return NextResponse.json({ error: "agreement_not_found" }, { status: 404, headers: noStore });
  const admin = createAdminClient();
  const { data: agreement, error } = await admin.from("agreements")
    .select("id, owner_id, borrower_id, state, created_at, updated_at")
    .eq("id", id).or(`owner_id.eq.${session.userId},borrower_id.eq.${session.userId}`).maybeSingle();
  if (error || !agreement) return NextResponse.json({ error: "agreement_not_found" }, { status: 404, headers: noStore });
  const [{ data: version, error: versionError }, { data: signatures, error: signaturesError }] = await Promise.all([
    admin.from("agreement_versions").select("canonical_payload, payload_hash, frozen_at").eq("agreement_id", id).eq("version", 1).maybeSingle(),
    admin.from("signatures").select("role, user_id, signing_kid, signature, received_at").eq("agreement_id", id).eq("version", 1).order("received_at", { ascending: true }),
  ]);
  if (versionError || signaturesError || !version) return NextResponse.json({ error: "agreement_unavailable" }, { status: 503, headers: noStore });
  try {
    const payload = JSON.parse(version.canonical_payload) as unknown;
    const validated = await validateAgreementPayload(payload);
    if (validated.payloadHash !== version.payload_hash) throw new Error("payload_hash_mismatch");
    const proofSignatures = (signatures ?? []).map((row) => ({
      role: row.role,
      userId: row.user_id,
      signingKid: row.signing_kid,
      signature: signatureToB64(row.signature),
    }));
    const receipts = (signatures ?? []).map((row) => ({ role: row.role, receivedAt: row.received_at }));
    return NextResponse.json({
      agreement: { id: agreement.id, state: agreement.state, role: agreement.owner_id === session.userId ? "owner" : "borrower", createdAt: agreement.created_at, updatedAt: agreement.updated_at },
      proof: { format: "trustproof.proof.v1", payload: validated.payload, payloadHash: validated.payloadHash, signatures: proofSignatures, receipts },
    }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "agreement_integrity_check_failed" }, { status: 503, headers: noStore });
  }
}
