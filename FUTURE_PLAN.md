# DialogueEditorWeb 今後の拡張案

現時点ではブラウザ内（`localStorage`）での複数コンテナ管理・JSONファイル入出力・JSONテキスト貼り付け読み込みまでを実装済みです。
以下は今後追加する機能の案として保存しています。

## 1. GitHub 専用リポジトリ／フォルダでの管理
- **目的**: スマホ・PC間でデータを消さずに共有し、バージョン管理する。
- **方式案**:
  - Webエディタから GitHub REST API（Personal Access Token）を使い、指定リポジトリの `dialogues/*.json` を直接一覧取得・読み込み・保存（コミット）する。
  - ホスティング自体は GitHub Pages / Cloudflare Pages / Vercel 等に配置して、URLを開くだけで使えるようにする。

## 2. サイトに近い場所（クラウドDB / ストレージ）への保存
- **目的**: iOS Safari の7日間アクセスなしによるデータ削除などを防ぎ、ログインやトークンなしでも安全に保存する。
- **方式案**:
  - Cloudflare Pages + Cloudflare KV / R2、または Vercel + Blob / Supabase などの軽量ストレージを同じホスティング先に配置する。

## 3. Unity 側の JSON Export / Import Editor 拡張
- **目的**: 既存の `DialogueContainer`（`.asset`）を JSON に書き出して Web エディタで編集し、また Unity に戻す。
- **方式案**:
  - Unity Editor 上に `DialogueContainer` ⇄ JSON の双方向変換ウィンドウを追加する。
