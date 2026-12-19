"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Candidate, Card, Deck, DeckLang, Lang, LIMITS, LANG_LABEL, PhotoRow,
  Usage, currentMonth, speak, uid,
} from "@/lib/model";

type View = "home" | "create" | "cards" | "review" | "pricing";
type CreateTab = "translate" | "manual" | "photo";

const LS_KEY = "sakucard-v1";

interface State {
  decks: Deck[];
  cards: Card[];
  usage: Usage;
  lastLang: Lang;
}

function seedState(): State {
  const now = Date.now();
  const deck: Deck = { id: uid(), name: "英語サンプル", lang: "en", createdAt: now };
  const words: [string, string, string][] = [
    ["apple", "りんご", "アッポー"], ["bridge", "橋", "ブリッジ"],
    ["careful", "注意深い", "ケアフル"], ["decide", "決める", "ディサイド"],
    ["enough", "十分な", "イナフ"], ["future", "未来", "フューチャー"],
    ["garden", "庭", "ガーデン"], ["history", "歴史", "ヒストリー"],
  ];
  return {
    decks: [deck],
    cards: words.map(([front, back, reading], i) => ({
      id: uid() + i, deckId: deck.id, front, back, reading, lang: "en" as DeckLang,
      createdAt: now, dueAt: now, intervalDays: 0, ease: 2.5, reviews: 0,
    })),
    usage: { month: currentMonth(), generate: 0, photo: 0, guestGenerate: 0, guestPhoto: 0 },
    lastLang: "en",
  };
}

function loadState(): State {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return seedState();
    const s = JSON.parse(raw) as State;
    if (s.usage.month !== currentMonth()) {
      s.usage = { ...s.usage, month: currentMonth(), generate: 0, photo: 0 };
    }
    return s;
  } catch {
    return seedState();
  }
}

export default function Page() {
  const [view, setView] = useState<View>("home");
  const [state, setState] = useState<State | null>(null);
  const [toast, setToast] = useState<{ msg: string; undoId?: string } | null>(null);

  useEffect(() => { setState(loadState()); }, []);
  useEffect(() => {
    if (state) localStorage.setItem(LS_KEY, JSON.stringify(state));
  }, [state]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const dueCards = useMemo(
    () => (state ? state.cards.filter((c) => c.dueAt <= Date.now()) : []),
    [state],
  );

  if (!state) return <main className="app"><p className="muted">読み込み中…</p></main>;

  const update = (fn: (s: State) => State) => setState((s) => (s ? fn(structuredClone(s)) : s));

  const deckForLang = (lang: Lang): Deck | null =>
    state.decks.find((d) => d.lang === lang) ?? null;

  const ensureDeck = (lang: DeckLang, name: string): string | null => {
    const existing = state.decks.find((d) => d.lang === lang);
    if (existing) return existing.id;
    if (state.decks.length >= LIMITS.freeDecks) return null;
    const deck: Deck = { id: uid(), name, lang, createdAt: Date.now() };
    update((s) => { s.decks.push(deck); return s; });
    return deck.id;
  };

  const addCard = (card: Omit<Card, "id" | "createdAt" | "dueAt" | "intervalDays" | "ease" | "reviews">): string | null => {
    if (state.cards.length >= LIMITS.freeCards) {
      setToast({ msg: `無料プランはカード${LIMITS.freeCards}枚までです` });
      return null;
    }
    const id = uid();
    const now = Date.now();
    update((s) => {
      s.cards.push({ ...card, id, createdAt: now, dueAt: now, intervalDays: 0, ease: 2.5, reviews: 0 });
      return s;
    });
    return id;
  };

  const undoCard = (id: string) => {
    update((s) => { s.cards = s.cards.filter((c) => c.id !== id); return s; });
    setToast(null);
  };

  return (
    <main className="app">
      <header className="top">
        <div className="logo">さく<span>カード</span></div>
        <span className="guest-badge">ゲスト利用中</span>
      </header>

      {view === "home" && (
        <Home state={state} due={dueCards.length} go={setView} update={update} />
      )}
      {view === "create" && (
        <Create
          state={state} update={update} addCard={addCard}
          ensureDeck={ensureDeck} deckForLang={deckForLang}
          notify={(msg, undoId) => setToast({ msg, undoId })}
        />
      )}
      {view === "cards" && <Cards state={state} update={update} />}
      {view === "review" && <Review state={state} update={update} go={setView} />}
      {view === "pricing" && <Pricing state={state} />}

      {toast && (
        <div className="toast">
          <span>{toast.msg}</span>
          {toast.undoId && <button onClick={() => undoCard(toast.undoId!)}>取り消す</button>}
        </div>
      )}

      <nav className="bottom">
        <div className="inner">
          {([
            ["home", "⌂", "ホーム"], ["create", "＋", "作る"], ["cards", "▦", "カード"],
            ["review", "↻", `復習${dueCards.length ? ` (${dueCards.length})` : ""}`],
            ["pricing", "¥", "料金"],
          ] as [View, string, string][]).map(([v, ico, label]) => (
            <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)}>
              <span className="ico">{ico}</span>{label}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}

function Home({ state, due, go, update }: {
  state: State; due: number; go: (v: View) => void;
  update: (fn: (s: State) => State) => void;
}) {
  const [deckName, setDeckName] = useState("");
  const addDeck = () => {
    const name = deckName.trim();
    if (!name) return;
    if (state.decks.length >= LIMITS.freeDecks) return;
    update((s) => {
      s.decks.push({ id: uid(), name, lang: "free", createdAt: Date.now() });
      return s;
    });
    setDeckName("");
  };
  return (
    <>
      <p className="tagline">単語プリントを撮るだけ。日本語を入れるだけ。<br />暗記カードがすぐできる。</p>
      <div className="stats" style={{ marginBottom: 14 }}>
        <div className="stat"><b>{due}</b><small>今日の復習</small></div>
        <div className="stat"><b>{state.cards.length}</b><small>カード総数 / {LIMITS.freeCards}</small></div>
        <div className="stat"><b>{state.decks.length}</b><small>デッキ / {LIMITS.freeDecks}</small></div>
      </div>
      <button className="btn" onClick={() => go("create")}>＋ カードを作る</button>
      <button className="btn btn-sub" style={{ marginTop: 10 }} onClick={() => go("review")} disabled={due === 0}>
        今日の復習を始める（{due}枚）
      </button>
      <div className="card" style={{ marginTop: 16 }}>
        <h2>デッキ</h2>
        {state.decks.map((d) => (
          <div className="deck-item" key={d.id}>
            <div className="grow">
              <div className="ellipsis" style={{ fontWeight: 700 }}>{d.name}</div>
              <div className="muted">
                {d.lang === "free" ? "自由デッキ" : LANG_LABEL[d.lang]} ・
                {state.cards.filter((c) => c.deckId === d.id).length}枚
              </div>
            </div>
            <button
              className="btn-ghost btn-danger"
              onClick={() => {
                if (confirm(`デッキ「${d.name}」と中のカードを削除しますか？`)) {
                  update((s) => {
                    s.decks = s.decks.filter((x) => x.id !== d.id);
                    s.cards = s.cards.filter((c) => c.deckId !== d.id);
                    return s;
                  });
                }
              }}
            >削除</button>
          </div>
        ))}
        {state.decks.length < LIMITS.freeDecks ? (
          <div className="row" style={{ marginTop: 12 }}>
            <input type="text" placeholder="新しい自由デッキ名" value={deckName}
              onChange={(e) => setDeckName(e.target.value)} />
            <button className="btn" style={{ flex: "0 0 88px" }} onClick={addDeck}>追加</button>
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 10 }}>無料プランはデッキ{LIMITS.freeDecks}つまでです。</p>
        )}
      </div>
      <p className="muted">
        ゲスト利用：候補生成あと{Math.max(0, LIMITS.guestGenerate - state.usage.guestGenerate)}回・
        写真読み取りあと{Math.max(0, LIMITS.guestPhoto - state.usage.guestPhoto)}枚。
        カードはこの端末に保存されます。
      </p>
    </>
  );
}

function Create({ state, update, addCard, ensureDeck, deckForLang, notify }: {
  state: State;
  update: (fn: (s: State) => State) => void;
  addCard: (c: Omit<Card, "id" | "createdAt" | "dueAt" | "intervalDays" | "ease" | "reviews">) => string | null;
  ensureDeck: (lang: DeckLang, name: string) => string | null;
  deckForLang: (lang: Lang) => Deck | null;
  notify: (msg: string, undoId?: string) => void;
}) {
  const [tab, setTab] = useState<CreateTab>("translate");
  const [lang, setLang] = useState<Lang>(state.lastLang);
  const pickLang = (l: Lang) => {
    setLang(l);
    update((s) => { s.lastLang = l; return s; });
  };
  return (
    <>
      <div className="tabs">
        {([["translate", "翻訳して作る"], ["manual", "裏表入力"], ["photo", "写真から作る"]] as [CreateTab, string][]).map(
          ([t, label]) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{label}</button>
          ),
        )}
      </div>
      <div className="langs">
        {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
          <button key={l} className={lang === l ? "on" : ""} onClick={() => pickLang(l)}>
            {LANG_LABEL[l]}
          </button>
        ))}
      </div>
      {tab === "translate" && (
        <TranslateTab state={state} lang={lang} update={update} addCard={addCard}
          ensureDeck={ensureDeck} deckForLang={deckForLang} notify={notify} />
      )}
      {tab === "manual" && (
        <ManualTab state={state} lang={lang} addCard={addCard} ensureDeck={ensureDeck} notify={notify} />
      )}
      {tab === "photo" && (
        <PhotoTab state={state} lang={lang} update={update} addCard={addCard}
          ensureDeck={ensureDeck} deckForLang={deckForLang} notify={notify} />
      )}
    </>
  );
}

type CreateProps = {
  state: State; lang: Lang;
  update: (fn: (s: State) => State) => void;
  addCard: (c: Omit<Card, "id" | "createdAt" | "dueAt" | "intervalDays" | "ease" | "reviews">) => string | null;
  ensureDeck: (lang: DeckLang, name: string) => string | null;
  deckForLang: (lang: Lang) => Deck | null;
  notify: (msg: string, undoId?: string) => void;
};

function TranslateTab({ state, lang, update, addCard, ensureDeck, notify }: CreateProps) {
  const [text, setText] = useState("");
  const [cands, setCands] = useState<Candidate[]>([]);
  const [mock, setMock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const remaining = LIMITS.guestGenerate - state.usage.guestGenerate;

  const generate = async () => {
    const q = text.trim();
    if (!q || loading) return;
    if (remaining <= 0) {
      setError("ゲストの候補生成上限（5回）に達しました。登録すると月30回まで使えます（登録機能は準備中）。");
      return;
    }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: q, lang }),
      });
      const data = await res.json();
      setCands(data.candidates ?? []);
      setMock(Boolean(data.mock));
      update((s) => { s.usage.generate += 1; s.usage.guestGenerate += 1; return s; });
    } catch {
      setError("候補生成に失敗しました。通信環境を確認してください。");
    } finally { setLoading(false); }
  };

  const save = (c: Candidate) => {
    const deckId = ensureDeck(lang, `${LANG_LABEL[lang]}デッキ`);
    if (!deckId) { notify(`無料プランはデッキ${LIMITS.freeDecks}つまでです`); return; }
    const id = addCard({
      deckId, front: c.word, back: text.trim(), reading: c.reading, pos: c.pos,
      note: c.note, example: c.example, exampleJa: c.exampleJa, lang,
    });
    if (id) {
      notify(`「${c.word}」を保存しました`, id);
      setText(""); setCands([]);
      inputRef.current?.focus(); // 連続登録：すぐ次の入力へ
    }
  };

  return (
    <div className="card">
      <label className="f" htmlFor="ja-input">日本語を入力（ゲスト残り{Math.max(0, remaining)}回）</label>
      <div className="row">
        <input id="ja-input" ref={inputRef} type="text" placeholder="例：予約"
          value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") generate(); }} autoFocus />
        <button className="btn" style={{ flex: "0 0 104px" }} onClick={generate} disabled={loading || !text.trim()}>
          {loading ? "生成中…" : "候補を出す"}
        </button>
      </div>
      {error && <div className="notice" style={{ marginTop: 12 }}>{error}</div>}
      {cands.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <p className="muted" style={{ marginBottom: 10 }}>
            タップで保存して、すぐ次の入力へ進みます。
            {mock && <span className="badge badge-mock">モック候補</span>}
          </p>
          {cands.map((c, i) => (
            <button className="cand" key={i} onClick={() => save(c)}>
              <span className="word">{c.word}</span>
              <span className="meta"> {c.reading}・{c.pos}</span>
              <div className="meta">{c.note}</div>
              {c.example && (
                <div className="ex">{c.example}<small>{c.exampleJa}</small></div>
              )}
            </button>
          ))}
          {cands[0] && (
            <button className="btn-ghost" onClick={() => speak(cands[0].word, lang)}>
              🔊 第一候補を聞く
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ManualTab({ state, lang, addCard, ensureDeck, notify }: {
  state: State; lang: Lang;
  addCard: CreateProps["addCard"];
  ensureDeck: CreateProps["ensureDeck"];
  notify: CreateProps["notify"];
}) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [deckId, setDeckId] = useState<string>("");
  const frontRef = useRef<HTMLInputElement>(null);

  const save = () => {
    if (!front.trim() || !back.trim()) return;
    let target = deckId;
    if (!target) {
      const id = ensureDeck("free", "自由デッキ");
      if (!id) { notify(`無料プランはデッキ${LIMITS.freeDecks}つまでです`); return; }
      target = id;
    }
    const deck = state.decks.find((d) => d.id === target);
    const id = addCard({
      deckId: target, front: front.trim(), back: back.trim(),
      lang: deck?.lang ?? "free",
    });
    if (id) {
      notify("カードを保存しました", id);
      setFront(""); setBack("");
      frontRef.current?.focus();
    }
  };

  return (
    <div className="card">
      <p className="muted">言語に限らず、何でも暗記カードにできます。</p>
      <label className="f" htmlFor="front">表面</label>
      <input id="front" ref={frontRef} type="text" placeholder="例：光合成"
        value={front} onChange={(e) => setFront(e.target.value)} autoFocus />
      <div style={{ textAlign: "center", margin: "8px 0" }}>
        <button className="btn-ghost" onClick={() => { setFront(back); setBack(front); }}>
          ⇅ 表面と裏面を入れ替え
        </button>
      </div>
      <label className="f" htmlFor="back">裏面</label>
      <input id="back" type="text" placeholder="例：光エネルギーで糖を作る働き"
        value={back} onChange={(e) => setBack(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
      <label className="f" htmlFor="deck">デッキ</label>
      <select id="deck" value={deckId} onChange={(e) => setDeckId(e.target.value)}>
        <option value="">自由デッキ（自動）</option>
        {state.decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <button className="btn" style={{ marginTop: 16 }} onClick={save}
        disabled={!front.trim() || !back.trim()}>
        保存して次へ
      </button>
      <p className="muted" style={{ marginTop: 10 }}>現在の言語設定：{LANG_LABEL[lang]}（自由デッキでは音声は日本語）</p>
    </div>
  );
}

interface EditRow extends PhotoRow { include: boolean; key: string }

function PhotoTab({ state, lang, update, addCard, ensureDeck, notify }: CreateProps) {
  const [rows, setRows] = useState<EditRow[]>([]);
  const [mock, setMock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const remaining = LIMITS.guestPhoto - state.usage.guestPhoto;
  const existing = useMemo(
    () => new Set(state.cards.map((c) => c.front.trim().toLowerCase())),
    [state.cards],
  );

  const run = async (payload: Record<string, unknown>) => {
    if (remaining <= 0) {
      setError("ゲストの写真読み取り上限（1枚）に達しました。登録すると月3枚まで使えます（登録機能は準備中）。");
      return;
    }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/photo", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, lang }),
      });
      const data = await res.json();
      const got = (data.rows ?? []) as PhotoRow[];
      setRows(got.map((r, i) => ({ ...r, include: true, key: `${i}-${r.front}` })));
      setMock(Boolean(data.mock));
      update((s) => { s.usage.photo += 1; s.usage.guestPhoto += 1; return s; });
    } catch {
      setError("読み取りに失敗しました。通信環境を確認してください。");
    } finally { setLoading(false); }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.split(",")[1] ?? "";
      run({ imageBase64: base64, mimeType: file.type || "image/jpeg" });
    };
    reader.readAsDataURL(file);
  };

  const bulkSave = () => {
    const targets = rows.filter((r) => r.include && r.front.trim() && r.back.trim());
    if (!targets.length) return;
    const deckId = ensureDeck(lang, `${LANG_LABEL[lang]}デッキ`);
    if (!deckId) { notify(`無料プランはデッキ${LIMITS.freeDecks}つまでです`); return; }
    let saved = 0;
    for (const r of targets) {
      const id = addCard({ deckId, front: r.front.trim(), back: r.back.trim(), lang });
      if (id) saved += 1; else break;
    }
    notify(`${saved}枚のカードを作成しました`);
    setRows([]);
  };

  const patch = (key: string, p: Partial<EditRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  return (
    <div className="card">
      <p className="muted">
        単語表・単語プリントを撮るだけ。写真は処理後に保存されません。
        （ゲスト残り{Math.max(0, remaining)}枚）
      </p>
      <label className="btn" style={{ marginTop: 14 }}>
        📷 写真を撮る・選ぶ
        <input type="file" accept="image/*" capture="environment" hidden
          onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      <button className="btn btn-sub" style={{ marginTop: 10 }} disabled={loading}
        onClick={() => run({ sample: true })}>
        サンプルプリントで試す
      </button>
      {loading && <p className="muted" style={{ marginTop: 12 }}>読み取り中…</p>}
      {error && <div className="notice" style={{ marginTop: 12 }}>{error}</div>}
      {rows.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <p className="muted">
            内容を確認・修正してから作成してください。
            {mock && <span className="badge badge-mock">モック読み取り</span>}
          </p>
          {rows.map((r) => {
            const dup = existing.has(r.front.trim().toLowerCase());
            return (
              <div className="photo-row" key={r.key}>
                <input className="chk" type="checkbox" checked={r.include}
                  onChange={(e) => patch(r.key, { include: e.target.checked })} />
                <input type="text" value={r.front}
                  onChange={(e) => patch(r.key, { front: e.target.value })} />
                <button className="btn-ghost swap" aria-label="入れ替え"
                  onClick={() => patch(r.key, { front: r.back, back: r.front })}>⇄</button>
                <input type="text" value={r.back}
                  onChange={(e) => patch(r.key, { back: e.target.value })} />
                <span style={{ flex: "0 0 auto" }}>
                  {r.confidence < 0.8 && <span className="badge badge-warn">要確認</span>}
                  {dup && <span className="badge badge-dup">重複</span>}
                </span>
              </div>
            );
          })}
          <button className="btn" style={{ marginTop: 16 }} onClick={bulkSave}>
            選択した{rows.filter((r) => r.include).length}枚を作成
          </button>
        </div>
      )}
    </div>
  );
}

function Cards({ state, update }: {
  state: State; update: (fn: (s: State) => State) => void;
}) {
  const [q, setQ] = useState("");
  const [deckFilter, setDeckFilter] = useState("");
  const [editing, setEditing] = useState<Card | null>(null);

  const list = state.cards.filter((c) =>
    (!deckFilter || c.deckId === deckFilter) &&
    (!q || c.front.includes(q) || c.back.includes(q)),
  );

  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        <input type="text" placeholder="カードを検索" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={{ flex: "0 0 140px" }} value={deckFilter} onChange={(e) => setDeckFilter(e.target.value)}>
          <option value="">全デッキ</option>
          {state.decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div className="card">
        <h2>カード一覧（{list.length}枚）</h2>
        {list.length === 0 && <p className="muted">カードがありません。「作る」から追加してください。</p>}
        {list.map((c) => (
          <div className="card-item" key={c.id}>
            <div className="grow">
              <div className="ellipsis" style={{ fontWeight: 700 }}>
                {c.front}
                {c.reading && <span className="muted">（{c.reading}）</span>}
              </div>
              <div className="muted ellipsis">{c.back}</div>
            </div>
            <button className="btn-ghost" aria-label="音声"
              onClick={() => speak(c.front, c.lang ?? "free")}>🔊</button>
            <button className="btn-ghost" onClick={() => setEditing({ ...c })}>編集</button>
            <button className="btn-ghost btn-danger"
              onClick={() => update((s) => { s.cards = s.cards.filter((x) => x.id !== c.id); return s; })}>
              削除
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <div className="card">
          <h2>カードを編集</h2>
          <label className="f">表面</label>
          <input type="text" value={editing.front}
            onChange={(e) => setEditing({ ...editing, front: e.target.value })} />
          <label className="f">裏面</label>
          <input type="text" value={editing.back}
            onChange={(e) => setEditing({ ...editing, back: e.target.value })} />
          <label className="f">読み</label>
          <input type="text" value={editing.reading ?? ""}
            onChange={(e) => setEditing({ ...editing, reading: e.target.value })} />
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn btn-sub" onClick={() => setEditing(null)}>キャンセル</button>
            <button className="btn" onClick={() => {
              update((s) => {
                const i = s.cards.findIndex((x) => x.id === editing.id);
                if (i >= 0) s.cards[i] = editing;
                return s;
              });
              setEditing(null);
            }}>保存</button>
          </div>
        </div>
      )}
    </>
  );
}

function Review({ state, update, go }: {
  state: State;
  update: (fn: (s: State) => State) => void;
  go: (v: View) => void;
}) {
  const [queue, setQueue] = useState<string[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [direction, setDirection] = useState<"front" | "back">("front");
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (queue === null) {
      setQueue(state.cards.filter((c) => c.dueAt <= Date.now()).map((c) => c.id));
    }
    // 初回だけキューを作る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (queue === null) return <p className="muted">読み込み中…</p>;
  const card = state.cards.find((c) => c.id === queue[idx]);

  if (!card) {
    return (
      <div className="card flash">
        <div className="main">{done > 0 ? "復習完了！" : "今日の復習はありません"}</div>
        <p className="sub">
          {done > 0 ? `${done}枚を復習しました。おつかれさまです。` : "新しいカードを作ってみましょう。"}
        </p>
        <button className="btn" style={{ marginTop: 20, maxWidth: 280 }} onClick={() => go("create")}>
          カードを作る
        </button>
      </div>
    );
  }

  const question = direction === "front" ? card.front : card.back;
  const answer = direction === "front" ? card.back : card.front;
  const qLang = direction === "front" ? (card.lang ?? "free") : "ja";

  const grade = (g: "again" | "good" | "easy") => {
    const now = Date.now();
    update((s) => {
      const c = s.cards.find((x) => x.id === card.id);
      if (!c) return s;
      c.reviews += 1;
      if (g === "again") {
        c.intervalDays = 0;
        c.ease = Math.max(1.3, c.ease - 0.2);
        c.dueAt = now + 10 * 60 * 1000; // 10分後
      } else if (g === "good") {
        c.intervalDays = c.intervalDays === 0 ? 1 : Math.round(c.intervalDays * c.ease);
        c.dueAt = now + c.intervalDays * 86400000;
      } else {
        c.intervalDays = c.intervalDays === 0 ? 3 : Math.round(c.intervalDays * c.ease * 1.3);
        c.ease = Math.min(2.8, c.ease + 0.1);
        c.dueAt = now + c.intervalDays * 86400000;
      }
      return s;
    });
    setDone((d) => d + 1);
    setFlipped(false);
    setIdx((i) => i + 1);
  };

  return (
    <>
      <div className="progress">
        <div style={{ width: `${queue.length ? (idx / queue.length) * 100 : 100}%` }} />
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn-ghost" onClick={() => { setDirection(direction === "front" ? "back" : "front"); setFlipped(false); }}>
          ⇄ 出題方向：{direction === "front" ? "表面→裏面" : "裏面→表面"}
        </button>
        <span className="muted" style={{ textAlign: "right" }}>{idx + 1} / {queue.length}</span>
      </div>
      <div className="card flash" onClick={() => setFlipped(true)}>
        <div className="main">{question}</div>
        {direction === "front" && card.reading && <div className="sub">{card.reading}</div>}
        <button className="btn-ghost" onClick={(e) => { e.stopPropagation(); speak(question, qLang); }}>
          🔊 聞く
        </button>
        {flipped ? (
          <div className="answer">
            <div className="main" style={{ fontSize: 28 }}>{answer}</div>
            {card.note && <div className="sub">{card.note}</div>}
            {card.example && <div className="sub">{card.example}<br />{card.exampleJa}</div>}
          </div>
        ) : (
          <p className="sub">タップで答えを表示</p>
        )}
      </div>
      {flipped && (
        <div className="grades">
          <button className="g-again" onClick={() => grade("again")}>まだ<br /><small>10分後</small></button>
          <button className="g-good" onClick={() => grade("good")}>覚えた<br /><small>間隔を延ばす</small></button>
          <button className="g-easy" onClick={() => grade("easy")}>簡単<br /><small>もっと延ばす</small></button>
        </div>
      )}
    </>
  );
}

function Pricing({ state }: { state: State }) {
  const [notice, setNotice] = useState("");
  return (
    <>
      <p className="tagline">料金プラン</p>
      {notice && <div className="notice">{notice}</div>}
      <div className="price-grid">
        <div className="plan">
          <h2>無料</h2>
          <div className="price">0円</div>
          <ul>
            <li>カード{LIMITS.freeCards}枚まで・デッキ{LIMITS.freeDecks}つまで</li>
            <li>学習言語1つ（自由デッキは数えない）</li>
            <li>候補生成 月{LIMITS.freeGenerateMonthly}回まで</li>
            <li>写真読み取り 月{LIMITS.freePhotoMonthly}枚まで</li>
            <li>作成3方法・復習・音声・検索</li>
          </ul>
          <p className="muted" style={{ marginTop: 10 }}>
            現在：カード{state.cards.length}枚／今月の候補生成{state.usage.generate}回・写真{state.usage.photo}枚
            （ゲスト上限：候補生成{LIMITS.guestGenerate}回・写真{LIMITS.guestPhoto}枚）
          </p>
        </div>
        <div className="plan pro">
          <h2>Pro 月額</h2>
          <div className="price">480円<span className="muted"> / 月</span></div>
          <ul>
            <li>カード・デッキ無制限</li>
            <li>英語・韓国語・中国語すべて</li>
            <li>候補生成 月{LIMITS.proGenerateMonthly}回まで</li>
            <li>写真読み取り 月{LIMITS.proPhotoMonthly}枚まで</li>
            <li>CSVエクスポート</li>
          </ul>
          <button className="btn" style={{ marginTop: 14 }}
            onClick={() => setNotice("決済機能は準備中です（Stripe連携予定）。")}>
            Proにする
          </button>
        </div>
        <div className="plan pro">
          <h2>Pro 年額</h2>
          <div className="price">3,980円<span className="muted"> / 年（月換算約332円）</span></div>
          <ul>
            <li>内容はPro月額と同じ</li>
          </ul>
          <button className="btn" style={{ marginTop: 14 }}
            onClick={() => setNotice("決済機能は準備中です（Stripe連携予定）。")}>
            年額Proにする
          </button>
        </div>
      </div>
    </>
  );
}
