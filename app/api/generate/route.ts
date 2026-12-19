import { NextRequest, NextResponse } from "next/server";
import { generateCandidates, hasGeminiKey, mockCandidates } from "@/lib/gemini";
import type { Lang } from "@/lib/model";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: { text?: string; lang?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const text = (body.text ?? "").trim().slice(0, 100);
  const lang = (["en", "ko", "zh"].includes(body.lang ?? "") ? body.lang : "en") as Lang;
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });

  if (!hasGeminiKey()) {
    return NextResponse.json({ candidates: mockCandidates(text, lang), mock: true });
  }
  try {
    const candidates = await generateCandidates(text, lang);
    return NextResponse.json({ candidates, mock: false });
  } catch (e) {
    // AI失敗時も画面を止めないようモックにフォールバック
    return NextResponse.json({
      candidates: mockCandidates(text, lang),
      mock: true,
      aiError: true,
      aiErrorDetail: e instanceof Error ? e.message.slice(0, 300) : "unknown",
    });
  }
}
