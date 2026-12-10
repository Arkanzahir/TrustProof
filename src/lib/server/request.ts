import "server-only";

export async function readJson(request: Request, maxBytes = 8192): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (contentType !== "application/json" || declaredLength > maxBytes) throw new Error("invalid_request");
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new Error("invalid_request");
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid_request");
  return parsed as Record<string, unknown>;
}

export function hasExactKeys(value: object, names: string[]) {
  const actual = Object.keys(value).sort();
  const expected = [...names].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export function isAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const normalized = new URL(origin).origin;
    const configured = process.env.NEXT_PUBLIC_SITE_URL;
    if (configured) return normalized === new URL(configured).origin;
    return process.env.NODE_ENV !== "production" && ["http://localhost:3000", "http://localhost:3001"].includes(normalized);
  } catch {
    return false;
  }
}
