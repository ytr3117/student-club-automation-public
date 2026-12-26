# Student Club Automation

学生団体の運営を、既存のクラウドサービスと小規模なプログラムで効率化するツール集です。大学の学生音楽団体での運営経験をもとに開発した仕組みを、他団体でも利用できるように汎用化しています。

## オンラインデモ

実際のGoogleサービスに接続せず、架空データで
システムの操作画面を確認できます。

- [プロジェクト紹介](https://ytr3117.github.io/student-club-automation-public/)
- [鍵管理操作デモ](https://ytr3117.github.io/student-club-automation-public/demo/index.html)
- [掲示板デモ](https://ytr3117.github.io/student-club-automation-public/demo/board.html)

## プロジェクト

| システム | 解決する課題 | 技術 |
| --- | --- | --- |
| [欠席連絡システム](attendance-system/) | 欠席・遅刻・早退の集約と共有 | Forms / Apps Script / Sheets / Calendar / Discord |
| [部室鍵管理・情報共有](clubroom-management/) | 鍵の所在、操作履歴、出欠・予定・お知らせの共有 | Apps Script / Sheets / HTML / CSS / JS |
| [部屋割り予定表変換](schedule-converter/) | Excelからカレンダーへ予定を転記する手間 | Python / openpyxl / CSV |

### ブラウザデモ

リポジトリのルートで `python -m http.server 8000` を実行し、ブラウザで [http://localhost:8000/docs/](http://localhost:8000/docs/) を開くと、鍵管理の操作画面・掲示板を架空データで試せます。GitHub Pages の公開元として `docs/` を指定することもできます。本番データやGoogleサービスには接続しません。

## 全体の仕組み

```mermaid
flowchart TD
  F[Google Forms] --> A[欠席連絡 GAS]
  A --> L[連絡記録 Sheets]
  A --> D[Discord]
  A --> C[出欠 Calendar]
  X[Excel 部屋割り表] --> P[Python CSV変換]
  P -->|管理者が確認・インポート| S[練習予定 Calendar]
  C -->|理由なしカレンダー| W[部室管理 Web]
  S --> W
  K[鍵・部員・履歴・お知らせ Sheets] <--> W
  W --> B[掲示板]
```

単独導入も可能です。部室管理の出欠・予定カレンダーは任意設定です。

## 設計方針

- 利用者の新規アカウント登録や専用サーバーの運用負担を抑える。
- 既存クラウドサービスの機能を利用して開発・保守コストを抑える。
- 年度交代時に、設定と導入手順を引き継げるようにする。
- 実データと公開用サンプルを分離する。

## 導入前に

本リポジトリは既存システムを基にした公開向けに整理したものです。実運用のデータ、Webhook、IDは含みません。
各 README の手順に従い、専用のテスト用アカウント・カレンダーで検証してください。欠席連絡・鍵管理の主要操作は開発者の検証用Google環境で動作確認済みです。Excel変換は実際の予定表で変換を確認しました。別団体の本番環境へ導入する場合は、設定・権限・データを個別に検証してください。
鍵管理の名前選択方式は本人認証ではありません。信頼できる部員のみにアクセスを制限し、外部の誰でも操作可能なデプロイを避けてください。

- [導入事例と設計の背景](docs/case-study.md)
- [変更内容と検証状況](docs/validation.md)
- [セキュリティ上の注意](SECURITY.md)

## ライセンス

本プロジェクトはMITライセンスのもとで公開しています。
詳細は [LICENSE](LICENSE) を参照してください。