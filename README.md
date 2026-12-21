# スケジュール帳

月の予定（日記・出来事まとめつき）、時間割（予定・実績・比較）、家事とToDo、買い物リスト、睡眠の記録をまとめて管理するウェブアプリです。
Googleアカウントでログインすると、PCとスマホで同じデータが見られます。

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | HTMLの骨組み（Firebase・ライブラリ・`js/main.js` を読み込む） |
| `css/app.css` | 画面のスタイル |
| `js/main.js` | アプリの入口（タブ・シート・お知らせ） |
| `js/store.js` | データの保存（Firebase／この端末） |
| `js/notes-github.js` | 考えごとノートの保存と GitHub 同期（通信あり。トークンはこの端末の中だけ。`CLAUDE.md` の中身もここ） |
| `js/lib/` | 日付・設定・カテゴリ・予定の計算・睡眠の計算（画面に触れない関数。`node --test` で試せる） |
| `js/ui/common.js` | 共通の画面部品（アイコン・シート・タグなど） |
| `js/ui/tasks.js`, `js/ui/memos.js` | 家事・ToDoの1行(チェックと実績)・さっと追加・メモ |
| `js/views/` | 各画面（ホーム・マンスリー・時間割・ToDo・考えごと・ヘルスなど）。ヘルスは下のメニューではなく、ホームの睡眠・歩数カードから開く |
| `js/sheets/` | 下から出る入力シート（予定・実績・睡眠・家事など） |
| `tests/` | `npm test`（関数のテスト）と `npm run smoke`（Playwright で開いて各タブを押す通しテスト） |
| `firebase-config.js` | Firebase の接続設定（下の手順で値を入れる） |
| `firestore.rules` | データベースのルール（本人だけが読み書きできる） |
| `manifest.webmanifest`, `sw.js`, `icons/` | ホーム画面に追加するための設定とアイコン |
| `vendor/htm-preact.js` | 画面を作るためのライブラリ（htm 3.1.1 + Preact） |
| `okikae/` | 置き換えごはん帳（三食・間食・体重の記録）。`https://nanashack.github.io/schedule-app/okikae/` で開く |

## ホーム画面(今日やることを一番上に)

- 一番上は「今日のToDo ○/○ 完了」とバー。未完了が上、完了は下に薄く(完了時刻・実績つき)。期限が今日の「いつかやる」もここに出ます
- 一覧の下の1行の欄に書いて Enter(または「追加」)だけでToDoを登録できます(時刻・カテゴリはあとから編集で)
- 右上の「平日/休日」で、その日のホームを切り替えます。土日・祝日は自動で休日。休日にすると仕事の定例予定も外れます(平日に戻すと元どおり)
- 休日のホーム:やること(午前・午後・いつでも)→ 買うもの → 時間割(折りたたみ)
- 記録:歩数・体重・睡眠。まだのものは赤く「未記録」。記録すると、名前に「体重」「歩数」などが入った家事・ToDoにもチェックがつきます
- メモ:日付なしで書けます。📌で上に固定、✓で完了にすると見えなくなります(データは `memos`)
- 家事・ToDo にチェックすると、時間を決めたものは予定の時刻のまま、時間なしのものはチェックした時刻を終わりとして実績に入ります。「時刻を直す」「✎ 直す」で実際の時刻に直すと「修正済み」と予定との差が出ます

## 買い物リスト

- 単発の買いもの(ペンライトなど)は今まで通り。チェックすると「買ったもの」に移ります
- 「いつもの」に、なくなったら買うもの(食料品・日用品など)を登録しておくと、押すだけで「買うもの」に入ります。買ってチェックすると買うものから消え、登録は残ります(データは `staples`。カテゴリは追加・名前の変更ができます)
- 上のボタン(すべて/食料品/日用品/単発)で絞り込めます。最後に選んだものをこの端末が覚えています

## Firebase の準備（初回だけ）

1. https://console.firebase.google.com を開き、Googleアカウントでログインして「プロジェクトを作成」
   - 名前は `schedule-app` など。Google アナリティクスはオフで構いません。
2. **ウェブアプリを登録**：プロジェクトのトップで `</>`（ウェブ）を押し、名前を入れて登録
   - 表示される `firebaseConfig` の値を `firebase-config.js` に入れます。
3. **ログインを有効にする**：左メニュー「構築」→「Authentication」→「始める」→「Google」を有効にして保存
4. **ログインを許可するドメインを追加**：Authentication の「設定」→「承認済みドメイン」に `nanashack.github.io` を追加
5. **データベースを作る**：「構築」→「Firestore Database」→「データベースを作成」
   - 場所は `asia-northeast1（東京）` がおすすめ。「本番環境モード」で作成します。
6. **ルールを設定**：Firestore の「ルール」タブに `firestore.rules` の内容を貼り付けて「公開」

`firebase-config.js` の値はブラウザに公開される前提の接続用の値で、秘密の鍵ではありません。
データを守るのは手順6のルールです。

## GitHub Pages で公開する

1. リポジトリの「Settings」→「Pages」
2. 「Build and deployment」の Source を「Deploy from a branch」、Branch を `main` / `/(root)` にして「Save」
3. 数分後に `https://nanashack.github.io/schedule-app/` で開けます

## スマホのホーム画面に追加する

- iPhone（Safari）：共有ボタン →「ホーム画面に追加」
- Android（Chrome）：メニュー →「ホーム画面に追加」または「アプリをインストール」

## claude.ai 版からデータを移す

1. claude.ai 版の「設定」→「データを書き出す」でファイルを保存
2. このアプリにログインして「設定」→「データを読み込む」でそのファイルを選ぶ

## 考えごとタブと「考えごとノートの同期」

下のメニューの「考えごと」で、箇条書きの入れ子でノートを書けます。`- [ ]` の行は [やることへ] で今日のToDoに、[やりたいことへ] で「やりたいこと」に送れます（送った先に「ノートを開く」が出ます）。「貼り付けて取り込む」でClaudeの返事から、「Claudeに渡す」でClaudeに続きを考えさせる文面をコピーできます。

ノートは、まずこの端末に保存されます。PCとスマホで共有したり、Claude Code から読み書きしたりするには GitHub のリポジトリに同期します。

1. GitHub で新しいリポジトリ `thinking-notes-data` を作る（公開範囲は **Private**）
2. GitHub の Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token
3. Repository access は「Only select repositories」で `thinking-notes-data` だけを選ぶ
4. Repository permissions の **Contents** を「Read and write」にする
5. 生成した `github_pat_…` を、アプリの「設定 → 考えごとノートの同期」に貼って「保存して同期」（スマホでも同じ設定を入れる）

トークンはその端末のブラウザ内（`localStorage`）にだけ保存され、Firestore にもデータの書き出しにも入りません。リポジトリが空のときは、アプリが `CLAUDE.md`（ノートの書き方）を最初に作ります。ノートは `notes/n-<英数字>.md` です。

## 置き換えごはん帳（okikae/）

夕飯の置き換えダイエット用に、三食・間食・体重を記録するアプリです。
スケジュール帳と同じ Firebase プロジェクトとGoogleアカウントを使い、データは `users/<自分のID>/okikae` に保存されます。
今の `firestore.rules`（本人だけが `users/<自分のID>/` の下を読み書きできる）のままで使えるので、Firebase 側の追加設定はいりません。
ホーム画面には `https://nanashack.github.io/schedule-app/okikae/` を開いてから追加します。
