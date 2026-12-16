import { NextResponse } from "next/server";
import { z } from "zod";
import { ConfigureRequestSchema, configure } from "@/lib/ai/configure";
import { RingConfigureRequestSchema, configureRing } from "@/lib/ai/ring-configure";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;

/**
 * POST /api/configure
 * Body: { product?: "watch", prompt, currentConfig: WatchConfig }
 *     | { product: "ring", prompt, currentConfig: RingConfig }
 * 200:  { patch: Partial<WatchConfig | RingConfig>, explanation: string, matchedBudget: boolean, total, budget, lang, source }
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
  const isRing = typeof json === "object" && json !== null && (json as { product?: unknown }).product === "ring";
  const parsed = (isRing ? RingConfigureRequestSchema : ConfigureRequestSchema).safeParse(json) as z.ZodSafeParseResult<
    z.infer<typeof ConfigureRequestSchema> | z.infer<typeof RingConfigureRequestSchema>
  >;
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request",
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }
  const data = parsed.data;
  const result = "product" in data && data.product === "ring" ? await configureRing(data) : await configure(data as z.infer<typeof ConfigureRequestSchema>);
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
