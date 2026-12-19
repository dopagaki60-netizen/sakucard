export type Lang = "en" | "ko" | "zh";
export type DeckLang = Lang | "free";

export const LANG_LABEL: Record<Lang, string> = {
  en: "英語",
  ko: "韓国語",
  zh: "中国語（簡体字）",
};

export const SPEECH_LANG: Record<string, string> = {
  en: "en-US",
  ko: "ko-KR",
  zh: "zh-CN",
  ja: "ja-JP",
  free: "ja-JP",
};

export interface Deck {
  id: string;
  name: string;
  lang: DeckLang;
  createdAt: number;
}

export interface Card {
  id: string;
  deckId: string;
  front: string;
  back: string;
  reading?: string;
  pos?: string;
  note?: string;
  example?: string;
  exampleJa?: string;
  lang?: DeckLang;
  createdAt: number;
  dueAt: number;
  intervalDays: number;
  ease: number;
  reviews: number;
}

export interface Candidate {
  word: string;
  reading: string;
  pos: string;
  note: string;
  example: string;
  exampleJa: string;
}

export interface PhotoRow {
  front: string;
  back: string;
  confidence: number; // 0-1
}

export interface Usage {
  month: string; // YYYY-MM
  generate: number;
  photo: number;
  guestGenerate: number;
  guestPhoto: number;
}

export const LIMITS = {
  guestGenerate: 5,
  guestPhoto: 1,
  freeCards: 300,
  freeDecks: 3,
  freeGenerateMonthly: 30,
  freePhotoMonthly: 3,
  proGenerateMonthly: 300,
  proPhotoMonthly: 30,
} as const;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function speak(text: string, lang: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH_LANG[lang] ?? "ja-JP";
  u.rate = 0.95;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}
