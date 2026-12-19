# セキュリティ方針

piyo-mcp は乳児の健康記録を扱うセルフホスト MCP です。公開 Issue にフィード URL、パスワード、実記録、子どもの実名を貼らないでください。

## 想定する脅威モデル

- パスワードを知っている人は、OAuth 連携後に保存済みの全記録を読めます。ユーザーごとのアカウントはありません。
- Google ログインを有効にすると、`GOOGLE_ALLOWED_DOMAINS` の Workspace 組織の全員が同じ権限で読めます。組織判定は ID トークンの `hd` クレームで行い、メールアドレスのドメインは信用しません。
- 28日を過ぎた記録は `OAUTH_KV` に残ります。フィード URL を失効しても、こちらに保存済みの記録は消えません。
- Data Feed URL が漏れると、この Worker を経由しなくても記録を取得できることがあります。URL は secret として扱ってください。
- パスワード認可、OAuth クライアント登録、トークン発行には、接続元 IP ごとに Cloudflare のレート制限がかかります。カウンターは Cloudflare の拠点ごとに管理されます。

## 運用上の注意

- `AUTH_PASSWORD` / `COOKIE_ENCRYPTION_KEY` / `PIYOLOG_FEED_URL` / `CHILD_NAME` は Worker secrets に置く。リポジトリやスクリーンショットに出さない。CI から載せる場合は GitHub Actions の repository secrets に同じ名前で入れる。
- 家族共有パスワードには `openssl rand -hex 32` などで生成した長いランダムな値を使います。
- パスワードや Google ログイン設定を変更すると、既存の連携は再認証が必要になります。全連携を取り消すには `AUTH_GRANT_EPOCH` を一度も使っていない値に変更してデプロイします。アーカイブやクライアント登録の削除は不要です。
- トークン、パスワード、フィード URL が漏れた場合は `AUTH_GRANT_EPOCH` を更新し、漏れた認証情報をローテーションしてください。フィードを無効化したあとも Worker のアーカイブは残ります。
- 母乳量は記録された ml だけを使い、授乳時間から推定しません。

## 報告

脆弱性は GitHub Issue ではなく、リポジトリの Security advisory、またはメンテナの連絡先へ非公開で報告してください。
