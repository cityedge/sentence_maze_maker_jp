# 導入と配布物

[GitHub Releases](https://github.com/cityedge/sentence_maze_maker_jp/releases) で **v2.0.0** の添付ファイルを確認してください。公開前や該当版の添付がない場合は [ソースから作成](DEVELOPMENT.md) できます。GitHubの「Source code」はリポジトリ一式です。プラグインの登録には専用ZIPを使います。

| 用途 | ZIPファイル |
| --- | --- |
| 5スキル一括 | `sentence-maze-studio-plugin-v0.11.1.zip` |
| 手元のブラウザで制作 | `sentence-maze-studio-browser-v2.0.0.zip` |
| 構造生成 | `sentence-maze-structure-skill-v1.3.1.zip` |
| 題材の相談 | `sentence-maze-ideas-skill-v1.2.0.zip` |
| 文章だけ作成 | `sentence-maze-maker-skill-v1.4.1.zip` |
| PNGとHTMLを出力 | `sentence-maze-renderer-skill-v1.3.1.zip` |
| 簡易版全自動の入口 | `sentence-maze-simple-auto-skill-v1.0.0.zip` |

## プラグインを使う

1. プラグインZIPの取り込みに対応した環境で、一括版を指定します。登録名は `cityedge-sentence-maze-studio` です。同名の旧版がある場合は既存の登録を更新します。利用できる登録方法や権限は環境ごとに確認してください。
2. 制作用チャットで「文章迷路スタジオ」を使える状態にします。まず「簡易版全自動で1題。今回はプロジェクトもください」と頼みます。
3. 13×17の画像、日本語の文字、HTMLの印刷ボタン、プロジェクトの再読込を確認します。画像が表示されないときは添付やリンクも確認します。

## スキルを個別に使う

スキルZIPに対応する環境なら必要なものを登録します。フォルダー方式ではZIPを展開し、各 `sentence-maze-…/SKILL.md` と同じ階層の `scripts`、`assets`、`references` などをまとめて保持します。ファイルが提供されないホストではスクリプトを実行できません。

- 既存の依頼JSONに書く場合は maker 単独で始められます。相談する場合は ideas も用意します。
- 全自動には simple-auto、structure、maker、renderer が必要です。対話制作も含めるなら5つすべてを入れます。
- Museの試作例はアンダースコア形式の登録名です。[変換例とプロンプト](DAILY_AUTOMATION.md)を参照してください。

## 実行環境

| 処理 | 使う環境 |
| --- | --- |
| 構造生成・取り込み | Node.js 20以上。外部パッケージ不要 |
| 文章の検証 | Python 3.10以上と `jsonschema>=4,<5`。Pythonが使えない場合は未検証の暫定結果を明示 |
| 単体HTML作成 | Python 3.10以上の標準ライブラリ |
| PNG出力 | Node.js、ネイティブCanvas（例 `@napi-rs/canvas`）、日本語フォント。Playwrightは明示的に選んだ場合のみ |

導入先の作業領域に依存関係を準備し、[構造生成](../plugin/skills/sentence-maze-structure/references/RUNTIME.md)、[文章検証](../plugin/skills/sentence-maze-maker/references/RUNTIME.md)、[描画](../plugin/skills/sentence-maze-renderer/references/RUNTIME.md)の各 `check-env` 手順で確認します。チャットの実行権限や画像表示機能はホストに依存します。

## ブラウザ版を使う

一式を展開し、`index.html` を開きます。エディターは `editor/index.html` です。Node.jsもPythonも不要です。[操作方法](../USER_GUIDE.md)を参照してください。
