import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Candidate, Lang, PhotoRow } from "./model";
import { LANG_LABEL } from "./model";

// サーバー側専用。GEMINI_API_KEY はクライアントに露出させない。
// Cloudflare Workers 本番では Secret は process.env に入らないため、
// getCloudflareContext().env から読む。ローカル開発では process.env にフォールバック。
function geminiConfig(): { key?: string; model: string } {
  let cfEnv: Record<string, unknown> = {};
  try {
    cfEnv = getCloudflareContext().env as unknown as Record<string, unknown>;
  } catch {
    // Cloudflare外（ローカル等）では process.env のみ使う
  }
  const pick = (name: string): string | undefined => {
    const v = cfEnv[name];
    if (typeof v === "string" && v) return v;
    return process.env[name] || undefined;
  };
  return {
    key: pick("GEMINI_API_KEY"),
    model: pick("GEMINI_MODEL") || "gemini-3.5-flash-lite",
  };
}

async function callGemini(parts: unknown[]): Promise<string> {
  const { key, model: MODEL } = geminiConfig();
  if (!key) throw new Error("GEMINI_API_KEY not set");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key,
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
      }),
    },
  );
  if (!res.ok) {
    // 原因切り分け用にステータスとGoogle側メッセージだけ残す（キーは含めない）
    let detail = "";
    try {
      const err = (await res.json()) as { error?: { status?: string; message?: string } };
      detail = `${err.error?.status ?? ""} ${err.error?.message ?? ""}`.trim().slice(0, 200);
    } catch {
      // 本文がJSONでない場合はステータスのみ
    }
    throw new Error(`Gemini API error: ${res.status} ${detail}`.trim());
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new Error("Gemini API empty response");
  return text;
}

export function hasGeminiKey(): boolean {
  return Boolean(geminiConfig().key);
}

export async function generateCandidates(text: string, lang: Lang): Promise<Candidate[]> {
  const prompt = [
    `日本語「${text}」を${LANG_LABEL[lang]}に翻訳した訳語候補を3件、JSON配列で返してください。`,
    `各要素は {"word": 訳語, "reading": 読み（発音のカタカナまたはピンイン等）, "pos": 品詞, "note": 短い使い分け（20字以内）, "example": 訳語を使った短い例文, "exampleJa": 例文の日本語訳} の形式。`,
    `よく使う順に並べ、JSON以外は出力しないでください。`,
  ].join("\n");
  const raw = await callGemini([{ text: prompt }]);
  const parsed = JSON.parse(raw) as Candidate[];
  return parsed.slice(0, 3).map((c) => ({
    word: String(c.word ?? ""),
    reading: String(c.reading ?? ""),
    pos: String(c.pos ?? ""),
    note: String(c.note ?? ""),
    example: String(c.example ?? ""),
    exampleJa: String(c.exampleJa ?? ""),
  }));
}

export async function readPhoto(
  imageBase64: string,
  mimeType: string,
  lang: Lang,
): Promise<PhotoRow[]> {
  // 写真はこのリクエスト処理中だけ使い、保存・ログ出力しない。
  const prompt = [
    `この画像は単語表・単語プリントです。単語と意味の対応を読み取り、JSON配列で返してください。`,
    `各要素は {"front": ${LANG_LABEL[lang]}の単語（または左側の語）, "back": 日本語の意味（または右側の語）, "confidence": 読み取り自信度0〜1} の形式。`,
    `番号・例文・見出しは除外し、単語と意味のペアだけを抽出してください。片側しか無い行は back を空文字にしてください。JSON以外は出力しないでください。`,
  ].join("\n");
  const raw = await callGemini([
    { text: prompt },
    { inlineData: { mimeType, data: imageBase64 } },
  ]);
  const parsed = JSON.parse(raw) as PhotoRow[];
  return parsed.map((r) => ({
    front: String(r.front ?? ""),
    back: String(r.back ?? ""),
    confidence: Math.min(1, Math.max(0, Number(r.confidence ?? 0.8))),
  }));
}

// ---- モック（GEMINI_API_KEY 未設定時のフォールバック） ----

const MOCK_DICT: Record<string, Record<Lang, Candidate[]>> = {
  予約: {
    en: [
      { word: "reservation", reading: "レザヴェーション", pos: "名詞", note: "席・部屋の予約", example: "I made a reservation for two.", exampleJa: "2名で予約しました。" },
      { word: "booking", reading: "ブッキング", pos: "名詞", note: "旅行・チケット系", example: "Your booking is confirmed.", exampleJa: "予約が確定しました。" },
      { word: "appointment", reading: "アポイントメント", pos: "名詞", note: "面会・診察の約束", example: "I have an appointment at 3.", exampleJa: "3時に約束があります。" },
    ],
    ko: [
      { word: "예약", reading: "イェヤク", pos: "名詞", note: "席・部屋の予約", example: "예약했어요.", exampleJa: "予約しました。" },
      { word: "약속", reading: "ヤクソク", pos: "名詞", note: "人との約束", example: "약속이 있어요.", exampleJa: "約束があります。" },
      { word: "주문", reading: "チュムン", pos: "名詞", note: "注文の予約", example: "주문 예약이요.", exampleJa: "注文の予約です。" },
    ],
    zh: [
      { word: "预约", reading: "yùyuē", pos: "動詞・名詞", note: "席・診察の予約", example: "我预约了座位。", exampleJa: "席を予約しました。" },
      { word: "预订", reading: "yùdìng", pos: "動詞", note: "ホテル・チケット", example: "我预订了酒店。", exampleJa: "ホテルを予約しました。" },
      { word: "订", reading: "dìng", pos: "動詞", note: "短く言うとき", example: "订两个座位。", exampleJa: "席を2つ予約します。" },
    ],
  },
};

export function mockCandidates(text: string, lang: Lang): Candidate[] {
  const hit = MOCK_DICT[text.trim()]?.[lang];
  if (hit) return hit;
  const label = LANG_LABEL[lang];
  return [1, 2, 3].map((i) => ({
    word: `（${label}候補${i}：${text}）`,
    reading: "モック",
    pos: "—",
    note: "GEMINI_API_KEY未設定のためモック表示",
    example: "",
    exampleJa: "",
  }));
}

export function mockPhotoRows(): PhotoRow[] {
  return [
    { front: "apple", back: "りんご", confidence: 0.98 },
    { front: "bridge", back: "橋", confidence: 0.95 },
    { front: "careful", back: "注意深い", confidence: 0.72 },
    { front: "decide", back: "決める", confidence: 0.9 },
    { front: "enough", back: "十分な", confidence: 0.55 },
  ];
}
