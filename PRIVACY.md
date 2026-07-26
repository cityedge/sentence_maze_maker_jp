# 文章迷路メーカー プライバシーとデータ取扱い

## 概要

文章迷路メーカーは、単体HTMLとして利用者のブラウザ内で動作します。アプリ本体にアカウント機能、サーバー保存、アクセス解析、広告、遠隔ログ送信はありません。

## ブラウザ内で処理するもの

- 迷路生成
- シード処理
- プロジェクトと `.textmaze` の読込・検証
- AI結果の検証
- Canvas描画
- PNG作成
- 印刷用画像作成
- ユーザープリセット管理

利用者が読み込んだJSONファイルは、アプリのJavaScriptがブラウザ内で読み取ります。アプリ本体がこれらの内容を外部サーバーへ送信する処理はありません。

## GPT連携

アプリはGPT APIを使用せず、依頼を自動送信しません。

**文章迷路AIライターを起動**を押すと、設定されたChatGPT上のGPT URLを新しいタブで開きます。その後、依頼JSONをChatGPTへ送信する操作は利用者自身が行います。

ChatGPT上で送信した内容は、OpenAIのサービス上で処理されます。ChatGPTのデータ取扱いは、利用者のアカウント、プラン、ワークスペース設定、OpenAIの規約とプライバシー設定に従います。

初期状態ではcityedgeが公開する標準GPTを開きます。標準GPTが利用できない場合や、自分で管理したい場合は、`GPT_SETUP.md`に従って個人用GPTを登録できます。

## localStorageへ保存するもの

| キー | 内容 |
|---|---|
| `textMaze.author` | 作者名 |
| `textMaze.aiGptUrl` | GPT URL |
| `textMaze.generationPresets.v1` | 迷路生成ユーザープリセット |
| `textMaze.writingPresets.v1` | 文章作成ユーザープリセット |
| `textMaze.designPresets.v1` | デザインユーザープリセット |

これらは、同じブラウザの同じサイト保存領域に保持されます。

次は `localStorage` へ自動保存しません。

- プロジェクト本体
- 完成文章
- GPT依頼とGPT結果
- 生成履歴
- PNG

必要なデータは利用者がファイルとして保存します。

## GPT URLの扱い

変更したGPT URLは `localStorage` だけに保存されます。

次には保存されません。

- `maze-project.json`
- `.textmaze`
- 迷路生成プリセット集
- 文章作成プリセット集
- デザインプリセット集

作品ファイルを受け取っただけで、第三者のGPT URLへ切り替わることはありません。

## ファイルダウンロード

プロジェクト、`.textmaze`、プリセット、PNGは、ブラウザの通常のダウンロード機能で端末へ保存されます。保存先とファイル管理は利用者のブラウザ・OSに依存します。

## データ削除

- ダウンロードファイル: 利用者がOS上で削除します。
- `localStorage`: ブラウザのサイトデータ削除機能を使用します。
- ChatGPT会話: ChatGPT上で利用者が管理します。

## file:// とHTTPS

`file://`で直接開いたHTMLの `localStorage` は、ブラウザごとの実装差があります。HTMLの場所やファイル名を変えると、別の保存領域として扱われる場合があります。

GitHub PagesなどのHTTPS環境では、同じ公開URLのサイト保存領域として扱われます。別ドメインへ移転すると、以前の `localStorage` は引き継がれません。

## 文章迷路エディター

付属の `editor/index.html` も外部通信を行いません。読み込んだrequest/result、編集、復旧読込、本体確認用JSON生成はブラウザ内で処理されます。

エディターは次を `localStorage` へ保存します。

| キー | 内容 |
|---|---|
| `textMazeEditor.result.<requestId>` | request別の自動下書き |
| `textMazeEditor.previewFillChar` | 本体確認用JSONの仮埋め文字 |

これらは利用者のブラウザ内にあり、メーカー本体の `textMaze.*` キーとは分離されています。

## ライセンス

ソフトウェアはMIT Licenseで提供されます。保証条項は `LICENSE` を参照してください。
