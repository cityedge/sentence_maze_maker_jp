# 描画の実行方法

## 配置と環境

`SKILL_ROOT` はホストから取得したこのスキルの実在ディレクトリ、`OUT` は今回専用の書き込み可能な空の出力先。固定の `/mnt/data` やカレントディレクトリを仮定しない。
リソース形式しかない場合は、`scripts/` と `assets/` の同梱ファイルをそのまま取り出し、この相対配置を保つ。`export_native.cjs` と `render-model.js` も必要。別名の検証器を探したり、同梱コードを記憶から書き直したりしない。

- HTML作成：Python 3.10以上の標準ライブラリのみ。pip依存なし。
- 標準のPNG出力：上記に加えNode.js 20以上と、ホストのOS／CPUに合う `@napi-rs/canvas` または `canvas` が必要。ネイティブのCanvas 2Dへ直接描く。Playwright、Chromium、jsdom、ブラウザの起動権限は不要。Node自体やネイティブライブラリの実行が禁止されている環境では使えない。
- HTMLを開く側：現行のChromium系ブラウザを推奨。サーバー不要。コード・入力データを内包し、ネット接続不要。日本語フォントは環境のものを使い、フォントファイルは同梱しない。
- `--check-env` はCanvasモジュールと日本語の描画可否を確認する。作品の検証ではない。標準探索先にパッケージがない場合は、ホストから得た実在パスを `--canvas-module`（または `MAZE_CANVAS_MODULE_PATH`）に指定する。ユーザーのWindows環境のパスを他環境で流用しない。依存関係やブラウザの自動インストールは行わない。
- 日本語フォントは実行環境のものを使う。欠落グリフの簡易検出はするが、文字の品質・欠けは画像でも確認する。必要なら `--font-file` に利用可能な日本語フォントファイルの実在パスを渡す。PNGに使ったフォントファイルはレポートへ記録し、正本の描画設定とHTMLは変更しない。フォントファイル／ネイティブバイナリをZIPへ同梱しない。

## 呼び出し

以下の `python` は、ホストで使用が許可された実在のPythonに置き換える。Pythonツール内では `subprocess.run([sys.executable, ...], capture_output=True, text=True)` を使える。

```sh
python "SKILL_ROOT/scripts/render_maze.py" --check-env
python "SKILL_ROOT/scripts/render_maze.py" --project "INPUT/project.maze-project.json" --result "INPUT/maze-ai-result.json" --request "INPUT/maze-ai-request.json" --output-dir "OUT"
```

通常の探索先にCanvasがないホストでは、両コマンドへ `--canvas-module "実在するCanvasパッケージのディレクトリ"` を付ける。`--font-file "実在する日本語フォントファイル"` も任意。いずれもプレースホルダーを実在位置に置き換える。成功時は `backend: native-canvas`、`browserUsed: false`、`glyphsChecked` と画像の実在を確認する。

HTMLを実ブラウザで検証したい場合やブラウザ描画が必要な場合は、利用が許可された環境でのみ `--png-backend browser --playwright-module "実在するPlaywrightパッケージのディレクトリ"` を明示する。これだけはPlaywrightとインストール済みChromiumが必要。標準経路からの自動切替は行わない。PNG出力成功をHTML操作確認の成功と同一視しない。

依頼ファイルがない場合は `--request` を省略できる。プロジェクトに保存された依頼記録と、現在の構造・文章規則・創作希望から計算したハッシュを照合する。依頼記録がないプロジェクトに、結果JSONのIDを勝手に書き込んで通してはいけない。元メーカーで依頼を発行した後にプロジェクトを保存する。
既存の完成プロジェクトだけなら `--result` も省略できる。現在対応する入力は `maze-project` であり、`.textmaze` を入力として再解釈しない。

オプション：`--mode text|answer|structure|labels`、`--cell-size 8..80`、`--scale 1|2`。省略時は問題表示、プロジェクトのセルサイズとPNG倍率。出力上限は1辺16,384px、合計4,000万画素。大きすぎる場合は倍率・セルサイズを下げて別の出力先で再実行する。迷路構造や本文は変更しない。

```sh
python "SKILL_ROOT/scripts/render_maze.py" --project "INPUT/project.maze-project.json" --result "INPUT/maze-ai-result.json" --output-dir "OUT" --html-only
```

これはブラウザ実行前のHTMLを作る。結果は `awaiting-browser`、`validated: false`。利用可能なブラウザで開き、検証合格・描画を確認してPNG保存する。成功済みPNGがあるようには報告しない。

## HTMLから印刷する

HTMLをダウンロードしてブラウザで開き、検証・描画後に「印刷 / Print」を押す。現在の表示モード（問題／答え／構造／区間ID）をPNG出力と同じ解像度で再描画し、ブラウザ標準の印刷画面を開く。Ctrl+Pやブラウザメニューからの印刷も同じ。印刷時は迷路だけをページ領域に収まるよう表示し、操作ボタンや画面枠を隠す。元のプロジェクト・画面表示は変更しない。

用紙サイズ・向き・余白・倍率・ヘッダー／フッター・プリンタ指定はブラウザやドライバ側で調整する。独自の設定画面や新しいタブ／ポップアップは使わない。ブラウザ内蔵の印刷プレビューが必要なため、チャット内の制限付き表示で動かない場合はダウンロードしたHTMLを手元のブラウザで開く。

## 出力・終了コード

| 状態 | 終了コード | 出力 |
| --- | --- | --- |
| `rendered` | 0 | `maze.png`、`maze.html`、`maze.maze-project.json`、`maze.textmaze`、`render-report.json` |
| `awaiting-browser` | 0 | HTMLとレポート。内容の検証は未実行 |
| `rejected` | 1 | 不合格理由。HTMLは開いてエラーを確認できるが、PNG／完成データを生成しない |
| `incomplete` | 2 | 実行基盤・入力読込等のエラー。作成済みHTMLがあれば利用可能 |

既存の成果物・入力と衝突する出力先は拒否する。新しい出力先で再試行し、古いPNGを今回の成功結果と誤認しない。レポートと実在するファイルを確認する。

## 元コードとの関係

`assets/maze-core.js` はブラウザ版メーカーのインラインJavaScriptのコピー。ページ全体の起動登録だけを無効にし、迷路生成画面やローカル設定の読み込みは起動しない。元の検証、文字配置、壁・入口・出口、色分け、Canvas描画をそのまま呼ぶ。`assets/render-model.js` が入力照合とサイズ確認をHTML／ネイティブで共有する。ネイティブ経路は同梱JSだけをNodeで読み、HTMLからはJSONデータだけを取り出す。HTML内の任意のスクリプトや外部URLは実行しない。

`assets/core-source.json` に元ファイルと抽出後のSHA-256を記録している。描画スキルのコピーだけを修正して両者の規則を分岐させない。ネイティブとブラウザではフォントやアンチエイリアスが異なるためPNGのバイト一致は保証しない。配置・壁・文章・色・指定寸法は同じ処理から得る。

プレビューの倍率・表示切替は画像出力にのみ反映する。ダウンロードするプロジェクトは、埋め込み済み文章と元の描画設定を保持する。結果の取り込み時刻は元メーカー同様、その実行時の時刻になる。
