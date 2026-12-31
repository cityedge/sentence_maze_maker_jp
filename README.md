# 文章迷路スタジオ v2.0.0

入口から出口まで、一マスずつ文字を拾って読むと物語が完成します。分かれ道の先にも、途中まで自然に読める別の文が続きます。

**[ブラウザで作る](https://cityedge.github.io/sentence_maze_maker_jp/) · [エディターで書く](https://cityedge.github.io/sentence_maze_maker_jp/editor/) · [スキルを導入する](docs/INSTALL.md) · [配布一覧](https://github.com/cityedge/sentence_maze_maker_jp/releases)**

<img src="images/simple.png" alt="13×17の簡易版「笑い声の郵便」。矢印から入り、壁を越えずに一文字ずつ読み進めてください。" width="390">

[この作品を編集するためのプロジェクト](samples/simple.maze-project.json) ／ [作品データ](samples/simple.textmaze) ／ [従来サイズの作例](images/sample_maze.png)

## まず一題作る

5スキル入りのプラグインを利用できる環境で、次のどちらかを伝えます。

| 作り方 | 依頼例 | 指定がないとき |
| --- | --- | --- |
| 標準 | 「文章迷路を作って。題材は一緒に考えたい」 | 21×21。題材を相談してから執筆 |
| 標準でおまかせ | 「文章迷路を作って。全部おまかせ」 | 21×21。確認を挟まず出力まで進行 |
| 簡易版全自動 | 「簡易版全自動で文章迷路を1題作って」 | 13×17。問題画像と印刷用HTMLを提示 |

標準と簡易版全自動の2モードです。どちらも7種類からサイズを指定でき、問題PNGのインライン表示を試みます。あとで編集したいときは「プロジェクトもください」と伝えてください。

ブラウザだけでも制作できます。メーカーで迷路を作り、依頼JSONを保存します。付属エディターで執筆して結果JSONを戻すと、印刷やPNG保存ができます。旧GPTやAPIキーは不要です。

## 目的別ガイド

- [クイックスタート](QUICK_START.md) で一題を作る。手元の迷路に文章だけを加える手順も掲載
- [導入と配布物](docs/INSTALL.md) でプラグイン、個別スキル、オフライン版を選ぶ
- [毎朝の自動生成](docs/DAILY_AUTOMATION.md) でdotとMuse向けの設定例・プロンプトを使う
- [ブラウザ操作](USER_GUIDE.md) と [エディター](editor/README.md) で調整・手直しする
- [v1からの移行](docs/MIGRATION.md) と [ファイル形式](FILE_FORMATS.md) で以前の作品を開く
- [共有前に確認する情報](PRIVACY.md) と [変更履歴](CHANGELOG.md) を読む

## 5つのスキル

| スキル | 役割 |
| --- | --- |
| [structure](plugin/skills/sentence-maze-structure/SKILL.md) | 標準の入口。迷路の生成、完成形の品質評価、正本の管理 |
| [ideas](plugin/skills/sentence-maze-ideas/SKILL.md) | 題材、舞台、分岐の先の展開を相談 |
| [maker](plugin/skills/sentence-maze-maker/SKILL.md) | 依頼の条件に沿って文章を作成・検証 |
| [renderer](plugin/skills/sentence-maze-renderer/SKILL.md) | 文章を迷路に配置し、PNGと印刷できる単体HTMLを出力 |
| [simple-auto](plugin/skills/sentence-maze-simple-auto/SKILL.md) | 簡易版全自動の入口。構造生成・執筆・描画を順に実行 |

迷路の座標を保持する `maze-project` が正本です。文章の依頼と結果はここから派生します。サイズと品質評価はブラウザ版とスキルで共通です。

## 開発と再配布

[ビルドと回帰テスト](docs/DEVELOPMENT.md) ／ [品質評価の根拠](tests/QUALITY.md) ／ [会話での確認項目](tests/ACCEPTANCE.md) ／ [MIT License](LICENSE)

スタジオとブラウザ版は v2.0.0、プラグインは v0.11.1、作品の保存形式は `1.0.0-draft.2` です。版番号はそれぞれ独立して管理します。
