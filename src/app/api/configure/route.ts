import { NextResponse } from "next/server";
import { ConfigureRequestSchema, configure } from "@/lib/ai/configure";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;

/**
 * POST /api/configure
 * Body: { prompt: string, currentConfig: WatchConfig }
 * 200:  { patch: Partial<WatchConfig>, explanation: string, matchedBudget: boolean, total, budget, lang, source }
 * 400:  { error, issues? } for malformed JSON or schema violations.
 */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 });
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON" }, { status: 400 });
  }
  const parsed = ConfigureRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request",
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }
  const result = await configure(parsed.data);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
