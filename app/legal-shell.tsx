import Link from "next/link";

// 法務ページ共通レイアウト。下書きである旨とプレースホルダーを目立たせる。
export function LegalShell({ title, children}: { title: string; children: React.ReactNode}) {
return (
<main className="legal">
<Link className="back" href="/">← さくカードに戻る</Link>
<h1>{title}</h1>
<div className="draft-banner">
⚠ 下書き・公開前に要確認：このページは未確定事項を含む下書きです。
<span className="placeholder">【要記入：○○】</span>
の箇所を記入し、内容を確認したうえで公開してください。
</div>
{children}
<footer className="footer-links">
<Link href="/terms">利用規約</Link>
<Link href="/privacy">プライバシーポリシー</Link>
<Link href="/legal">特定商取引法に基づく表記</Link>
</footer>
</main>
);
}

// 未決定事項のプレースホルダー（捏造防止のため目立たせる）
export function Todo({ children}: { children: React.ReactNode}) {
return <span className="placeholder">【要記入：{children}】</span>;
}
