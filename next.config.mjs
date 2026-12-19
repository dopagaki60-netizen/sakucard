import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// ローカル開発（next dev）でも Cloudflare のバインディングを使えるようにする
initOpenNextCloudflareForDev();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // APIルート（/api/generate, /api/photo）を使うため静的書き出しはしない。
  // Cloudflare Workers（OpenNext）へデプロイする。手順は README 参照。
  reactStrictMode: true,
};
export default nextConfig;
