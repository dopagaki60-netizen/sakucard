import { NextRequest, NextResponse } from "next/server";
import { hasGeminiKey, mockPhotoRows, readPhoto } from "@/lib/gemini";
import type { Lang } from "@/lib/model";

export const runtime = "nodejs";

// 写真は処理後に保存しない（このハンドラ内でのみ保持し、ログにも出さない）。
export async function POST(req: NextRequest) {
  let body: { imageBase64?: string; mimeType?: string; lang?: string; sample?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const lang = (["en", "ko", "zh"].includes(body.lang ?? "") ? body.lang : "en") as Lang;

  if (body.sample || !hasGeminiKey()) {
    return NextResponse.json({ rows: mockPhotoRows(), mock: true });
  }
  const imageBase64 = body.imageBase64 ?? "";
  const mimeType = body.mimeType ?? "image/jpeg";
  if (!imageBase64) return NextResponse.json({ error: "image required" }, { status: 400 });
  if (imageBase64.length > 12_000_000) {
    return NextResponse.json({ error: "image too large" }, { status: 413 });
  }
  try {
    const rows = await readPhoto(imageBase64, mimeType, lang);
    return NextResponse.json({ rows, mock: false });
  } catch (e) {
    return NextResponse.json({
      rows: mockPhotoRows(),
      mock: true,
      aiError: true,
      aiErrorDetail: e instanceof Error ? e.message.slice(0, 300) : "unknown",
    });
  }
}
