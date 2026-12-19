# さくカード（本番版PWA・土台）

単語プリントを撮るだけ。日本語を入れるだけ。暗記カードがすぐできる。

入力の手間をなくす暗記カードアプリ。作成方法は4つ：翻訳して作る（日本語1回入力→候補3件→1タップ保存→連続登録）、裏表入力（何でも暗記カードOK）、写真から作る（プレビュー確認後に一括作成、写真は保存しない）、貼り付け一括登録（タブ/カンマ区切り2列は表面・裏面そのまま、1列は表面のみで裏面空欄。AI候補生成を使わないため生成回数を消費しない）。

対応言語：英語・韓国語・中国語（簡体字）。音声はブラウザ標準の SpeechSynthesis。

## 現在の状態（土台）

- ゲスト利用：登録なしで使え、デッキ・カード・復習履歴・利用回数は端末内（localStorage）に保存
- ゲストAI上限：候補生成5回・写真読み取り1枚（画面表示＋制限あり）
- 無料上限：カード300枚・デッキ3つ（制限あり）。候補生成月30回・写真月3枚は表示のみ（登録機能とあわせてサーバー側判定を実装予定）
- 復習：両方向フラッシュカード、3段階評価、簡易間隔反復、今日の復習件数
- 料金画面：無料／Pro月額480円／Pro年額3,980円の表示のみ（決済未実装）
- 貼り付け一括登録：プレビューで編集・除外・重複バッジ確認後に一括作成。無料カード300枚上限を超える分は作成しない。AI候補生成は呼ばない
- CSVエクスポート：カード画面から表示中カードをUTF-8 BOM付きCSVでダウンロード（表面,裏面,読み,品詞,例文,例文訳,デッキ名,言語）。Pro機能想定だが決済未実装のため現在は試用中として誰でも利用可
- 法務ページ下書き：`/terms`（利用規約）、`/privacy`（プライバシーポリシー）、`/legal`（特定商取引法に基づく表記）。全画面フッターと料金画面からリンク。事業者名・所在地・連絡先等は【要記入】プレースホルダーで、公開前に記入・確認が必要
- PWA：manifest.json、アイコン、Service Worker（最低限のオフラインキャッシュ）、ホーム画面追加対応

### 未実装

- Supabase認証（登録・クラウド保存・ゲストデータ引き継ぎ）
- Stripe決済（定期購読・Webhook・解約導線）
- サーバー側の利用回数カウント／レート制限／無料・Pro上限判定
- 法務ページの確定（事業者名・所在地・電話・サポートメール・税込表記・解約手順等の記入と最終確認）

## ローカル起動

```bash
npm install
cp .env.example .env.local   # GEMINI_API_KEY を設定（任意）
npm run dev                  # http://localhost:3000
```

`GEMINI_API_KEY` が無い場合、候補生成・写真読み取りはモック結果を返します（画面に「モック」バッジ表示）。

ビルド確認：

```bash
npm run build
npm run start
```

## 環境変数

| 変数 | 用途 | 必須 |
| --- | --- | --- |
| `GEMINI_API_KEY` | Gemini APIキー（サーバー側のみ使用。クライアントに露出させない） | 任意（無ければモック） |
| `GEMINI_MODEL` | 使用モデル名（既定 `gemini-2.5-flash-lite`） | 任意 |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | 将来のSupabase連携用プレースホルダ | 未実装 |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `NEXT_PUBLIC_STRIPE_PRICE_MONTHLY` / `NEXT_PUBLIC_STRIPE_PRICE_YEARLY` | 将来のStripe連携用プレースホルダ | 未実装 |

APIキーは `.env.local`（gitignore済み）か、デプロイ先の環境変数設定に入れてください。チャットやコードに直接書かないこと。

## 構成とデプロイ（Cloudflare Workers / OpenNext）

Next.js（App Router）+ TypeScript。AI連携のためサーバー側APIルートを使っています：

- `POST /api/generate` … 日本語→訳語候補3件
- `POST /api/photo` … 写真→単語と意味のペア一覧（写真は保存・ログ出力しない）

APIルートがあるため完全な静的書き出しはできません。Cloudflare Workers向けアダプタ OpenNext（`@opennextjs/cloudflare`）を導入済みです。

- `wrangler.jsonc` … Worker名 `sakucard`、エントリ `.open-next/worker.js`、静的アセット `.open-next/assets`
- `open-next.config.ts` … OpenNext設定
- 公開URLは `https://sakucard.<アカウントのサブドメイン>.workers.dev`（無料。独自ドメインは当面買わない方針）

ローカルでWorkerとして確認：

```bash
npm run preview   # opennextjs-cloudflare build + preview（wrangler dev）
```

### デプロイ方法A：GitHub連携（Workers Builds）— 推奨

pushのたびに自動デプロイされます。

1. GitHubにprivateリポジトリ `sakucard` を作る（README等の初期ファイルは追加しない）
2. このフォルダでリモートを追加してpushする

   ```bash
   git remote add origin https://github.com/<ユーザー名>/sakucard.git
   git push -u origin main
   ```

3. Cloudflareダッシュボード → Workers & Pages → Create → Workers → Import a repository（GitHub連携を許可し、`sakucard` リポジトリを選択）
4. ビルド設定：Build command は `npx opennextjs-cloudflare build`、Deploy command は `npx opennextjs-cloudflare deploy`（または `npx wrangler deploy`）。プロジェクト名は `sakucard`
5. デプロイ完了後、`https://sakucard.<サブドメイン>.workers.dev` で開けることを確認する

### デプロイ方法B：手元から直接（wrangler）

```bash
npx wrangler login   # ブラウザでCloudflareアカウントにログイン（初回のみ）
npm run deploy       # opennextjs-cloudflare build + deploy
```

### 環境変数 GEMINI_API_KEY の設定

未設定でもモックで動きます。本物のAIを使う場合に設定してください。コードや `wrangler.jsonc` には書かないこと。

- 方法Bの場合：`npx wrangler secret put GEMINI_API_KEY`（入力プロンプトにキーを貼る）
- 方法A／ダッシュボードの場合：Cloudflare → Workers & Pages → `sakucard` → Settings → Variables and Secrets → Add → Type: Secret、名前 `GEMINI_API_KEY`
- モデルを変える場合は通常の変数 `GEMINI_MODEL` を追加（既定 `gemini-2.5-flash-lite`）

secretを登録したら再デプロイ（方法Aはpush、方法Bは `npm run deploy`）で反映されます。

## ディレクトリ

```
app/
  page.tsx            画面（ホーム／作る／カード／復習／料金）
  terms/ privacy/ legal/  法務ページ下書き（利用規約・プライバシーポリシー・特商法表記）
  legal-shell.tsx     法務ページ共通レイアウト
  layout.tsx          メタデータ・PWA設定
  globals.css         スマホ前提のスタイル
  api/generate/       候補生成API
  api/photo/          写真読み取りAPI
lib/
  model.ts            型・上限・音声
  gemini.ts           Gemini連携＋モック（サーバー専用）
public/
  manifest.json / sw.js / icons/
```
