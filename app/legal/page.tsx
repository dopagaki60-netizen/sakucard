import type { Metadata } from "next";
import { LegalShell, Todo } from "../legal-shell";

export const metadata: Metadata = { title: "特定商取引法に基づく表記｜さくカード" };

export default function LegalPage() {
  return (
    <LegalShell title="特定商取引法に基づく表記">
      <p>
        現在、決済機能は準備中であり、有料プランの販売は開始していません。
        以下は販売開始時に確定する表記の下書きです。
      </p>
      <table>
        <tbody>
          <tr>
            <th>販売事業者</th>
            <td><Todo>事業者名（屋号・氏名等）</Todo></td>
          </tr>
          <tr>
            <th>運営責任者</th>
            <td><Todo>運営責任者名</Todo></td>
          </tr>
          <tr>
            <th>所在地</th>
            <td>
              <Todo>所在地</Todo>
              <br />
              <span className="muted">
                ※請求があった場合に遅滞なく開示する方式を採る場合は、その旨と請求方法を明記すること
                <Todo>開示方式の可否を確認</Todo>
              </span>
            </td>
          </tr>
          <tr>
            <th>電話番号</th>
            <td>
              <Todo>電話番号</Todo>
              <br />
              <span className="muted">※所在地と同様、請求時開示方式の場合はその旨を明記すること</span>
            </td>
          </tr>
          <tr>
            <th>メールアドレス</th>
            <td><Todo>サポートメールアドレス</Todo></td>
          </tr>
          <tr>
            <th>販売価格</th>
            <td>
              Pro月額プラン：480円／月
              <br />
              Pro年額プラン：3,980円／年
              <br />
              <Todo>税込／税別の明記</Todo>
            </td>
          </tr>
          <tr>
            <th>商品代金以外に必要な費用</th>
            <td>インターネット接続に必要な通信料等は利用者の負担となります。</td>
          </tr>
          <tr>
            <th>支払方法</th>
            <td>
              クレジットカード等（決済代行：Stripeを利用予定）
              <Todo>対応する支払方法を確定</Todo>
            </td>
          </tr>
          <tr>
            <th>支払時期</th>
            <td>
              購入申込み時に初回分を決済し、以降は契約期間の満了ごとに自動更新され、
              更新日に登録された支払い方法へ請求されます。
            </td>
          </tr>
          <tr>
            <th>役務の提供時期</th>
            <td>決済完了後、速やかにPro機能を利用できます<Todo>提供開始の具体的なタイミングを確認</Todo>。</td>
          </tr>
          <tr>
            <th>契約期間・自動更新</th>
            <td>
              月額プランは1か月、年額プランは1年ごとに自動更新されます。
              解約しない限り契約は継続します。
            </td>
          </tr>
          <tr>
            <th>解約方法</th>
            <td>
              <Todo>解約の具体的手順（設定画面等）</Todo>
              から、次回更新日の前日までに解約手続きを行ってください。
              解約後も、支払い済みの契約期間が終了するまではPro機能を利用できます。
            </td>
          </tr>
          <tr>
            <th>返品・返金について</th>
            <td>
              デジタルサービスの性質上、法令で定める場合を除き、支払い済み料金の返金は
              原則として行いません。契約期間途中での解約による日割り返金も行いません。
            </td>
          </tr>
          <tr>
            <th>動作環境</th>
            <td>
              最新版の主要ブラウザ（スマートフォン・PC）で利用できるWebアプリ（PWA）です。
              音声読み上げはブラウザのSpeechSynthesis機能を利用します。
            </td>
          </tr>
          <tr>
            <th>表現・効果に関する注意</th>
            <td>
              AIによる訳語候補・写真読み取り結果の正確性や、学習成果を保証するものではありません。
            </td>
          </tr>
        </tbody>
      </table>
      <p className="muted">
        制定日：<Todo>制定日</Todo>／最終改定日：<Todo>改定日</Todo>
      </p>
    </LegalShell>
  );
}
