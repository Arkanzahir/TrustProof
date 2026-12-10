import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { fromB64 } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasExactKeys, isAllowedOrigin, readJson } from "@/lib/server/request";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  try {
    const body = await readJson(request, 1024);
    if (!hasExactKeys(body, ["token"]) || typeof body.token !== "string") throw new Error("invalid_request");
    const token = fromB64(body.token);
    if (token.byteLength !== 32) throw new Error("invalid_request");
    const tokenHashHex = createHash("sha256").update(token).digest("hex");
    const { data: agreementId, error } = await createAdminClient().rpc("consume_invitation", {
      p_token_hash_hex: tokenHashHex,
      p_user_id: session.userId,
    });
    if (error || typeof agreementId !== "string") throw new Error("invitation_invalid");
    return NextResponse.json({ agreementId }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "invitation_invalid_or_expired" }, { status: 404, headers: noStore });
  }
}
