# 文章迷路メーカー v1.0.0

文章迷路メーカーは、1マスに1文字を置き、入口から出口まで文章を読み進める「文章迷路」を作成するブラウザアプリです。

<p align="center">
  <img src="images/sample_maze.png" alt="文章迷路の作例「恋文は廊下を舞う」" width="760">
</p>

アプリが迷路の形、分岐、各区間の必要文字数を決定し、外部のカスタムGPT「文章迷路AIライター」が、その構造に合うタイトルと文章を生成します。戻ってきたJSONはアプリ側で検証され、条件に合格した場合だけ迷路へ配置されます。付属の「文章迷路エディター」では、人間による新規執筆、GPT結果の修正、作業途中の盤面確認ができます。

本版は正式公開版です。アプリの処理ロジックは `v1.0.0-beta.3` で確定した内容を維持し、公開用のタイトル、バージョン表記、ドキュメント、配布構成を整備しています。

## 主な機能

- シード指定による再現可能な迷路生成
- 正解ルート、誤答ルート、独立テキスト、漢字装飾、未充填領域の自動配置
- 迷路生成、文章作成、デザインのシステムプリセットとユーザープリセット
- GPT向け依頼JSONの出力・コピー
- GPT結果JSONのID、契約情報、文字数、禁止文字の検証と反映
- プロジェクトJSONによる作業保存・復元
- `.textmaze`による作品データの保存・受け渡し
- 構造、文章、答え、印刷イメージ、区間IDの表示
- PNG書き出しと印刷
- 付属の文章迷路エディターによる手動執筆、GPT結果修正、限定的な復旧読込
- 単体HTML、外部JavaScriptライブラリ不要

## すぐに使う

1. `index.html` をChromeまたはEdgeで開きます。
2. **迷路を作成**を押します。
3. 必要に応じて文章プリセットや創作希望を設定します。
4. **依頼JSONをコピー**または**依頼JSON出力**を使い、文章迷路AIライターへ渡します。
5. GPTが返したJSONを「テキストの流し込み」へ貼り付け、**検証・反映**します。
6. デザインを調整し、PNG、プロジェクト、または `.textmaze` を保存します。

詳しい手順は [QUICK_START.md](QUICK_START.md)、全機能の説明は [USER_GUIDE.md](USER_GUIDE.md) を参照してください。

## 付属ツール：文章迷路エディター

[`editor/index.html`](editor/index.html) は、メーカーが出力したAI依頼JSONを基に、人間がM・W・F・Kの文章を編集する補助ツールです。

- GPTを使わずに人間が文章を作成する
- 文字数不足、区間欠落、余分なIDなどを含むGPT結果を修正する
- 末尾が閉じていない軽微なJSONを、先頭から読める範囲で復旧する
- 作業途中の文章を非破壊で形式適合し、本体確認用JSONとしてコピーする

完成出力はGPTと同じ `maze-ai-result.json` です。メーカー本体の取込検証は従来どおり厳密に行われます。詳細は [editor/README.md](editor/README.md) を参照してください。

## 文章迷路AIライター

アプリの初期設定では、cityedgeが公開している標準の文章迷路AIライターを開きます。

標準GPTが利用できない場合、または動作や公開範囲を自分で管理したい場合は、配布物のInstructionsとKnowledgeファイルを使って、自分のChatGPT環境に同等のカスタムGPTを登録できます。登録方法は [GPT_SETUP.md](GPT_SETUP.md) を参照してください。

アプリはGPT APIを直接呼び出しません。利用者がボタンを押したときにChatGPTのページを開くだけです。依頼JSONを送る操作は、利用者自身がChatGPT上で行います。

## 保存形式

| 用途 | 形式 |
|---|---|
| 作業状態を完全保存 | `*.maze-project.json` |
| 作品の構造と文章を受け渡す | `*.textmaze` |
| GPTへ渡す依頼 | `*.maze-ai-request.json` |
| GPTから受け取る結果 | `*.maze-ai-result.json` またはJSONコードブロック |
| 迷路生成プリセット集 | `*.textmaze-generations` |
| 文章作成プリセット集 | `*.textmaze-writings` |
| デザインプリセット集 | `*.textmaze-designs` |
| 完成画像 | `*.png` |

形式の違いは [FILE_FORMATS.md](FILE_FORMATS.md) にまとめています。

## ローカル処理とプライバシー

迷路生成、ファイル読込、検証、Canvas描画、PNG作成はブラウザ内で処理します。アプリ本体にアクセス解析、広告、サーバー送信処理はありません。

GPTを開いて依頼を送る場合、その会話はChatGPT上で行われます。詳しくは [PRIVACY.md](PRIVACY.md) を参照してください。

## 推奨環境

- PC: 最新のGoogle ChromeまたはMicrosoft Edge
- スマートフォン: 最新のChrome
- JavaScriptとCanvas 2Dが有効なブラウザ

ローカルの `file://` でも動作します。GitHub PagesなどのHTTPS環境では、クリップボードや保存領域の挙動がより安定します。

## バージョン

- アプリ: `1.0.0`
- 完全プロジェクト: `1.0.0-draft.2`
- AI依頼・AI結果: `1.0.0-draft.2`
- `.textmaze`: `1.0.0-draft.2`
- GPTパッケージ: `1.0.0`（生成・検証ロジックはalpha.2.1から変更なし）
- 文章迷路エディター: `0.1.0`

## GitHubリポジトリ

公開用リポジトリ名は次を予定しています。

```text
sentense_maze_maker_jp
```

リポジトリのルートへ本パッケージの内容を配置すれば、`index.html` をそのままGitHub Pagesで公開できます。付属エディターは `editor/index.html` から開けます。

## パッケージ構成

```text
index.html
README.md
QUICK_START.md
USER_GUIDE.md
GPT_SETUP.md
FILE_FORMATS.md
PRIVACY.md
CHANGELOG.md
INTEGRATED_RELEASE_NOTES.md
LICENSE
images/
gpt/
editor/
schemas/
samples/
developer/
```

GPTのKnowledgeへ登録するのは、`gpt/knowledge/` 内の5ファイルだけです。`samples/` のJSONをKnowledgeへ登録しないでください。

## ライセンス

MIT Licenseです。詳細は `LICENSE` を参照してください。
