# ビルドと回帰テスト

ルートの `index.html` と `editor/index.html` は、直接ブラウザで開けます。プラグインのソースは `plugin/` にあります。生成した配布物はGitに含めません。

## 共有するコード

- `index.html` の `MAZE_PRESETS` と生成・検証・描画処理を正本にします。`generateV1Project` は独立文配置済みの候補を1つ作り、構造を検証します。
- 完成形の品質評価は `plugin/skills/sentence-maze-structure/scripts/maze_quality.cjs` で管理します。ブラウザと構造生成CLIはそれぞれ新規作成時に一度だけ選別処理を呼びます。
- `tools/sync_renderer_core.py` が品質評価をメーカーに埋め込み、ページ初期化を無効にしたエンジンと出典ハッシュを構造・描画の2スキルに同期します。埋め込み部分と `assets/maze-core.js` は直接編集しません。配布先で同期処理は不要です。
- `schemas/` と maker の `references/` の依頼・結果Schemaは同じ内容に保ちます。[既知の互換性課題](MIGRATION.md)を変更する際は、旧データとJS・Pythonの両方を検証してください。

## 配布物を作る

Python 3.10以上、PyYAML を使います。以下はリポジトリ直下に仮想環境を用意した場合のPowerShell例です。実行時の検証用に jsonschema 4系も導入します。

```powershell
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install PyYAML "jsonschema>=4,<5"
# 共有コードを変更した場合だけ同期
& $py -B tools/sync_renderer_core.py
& $py -B tools/build_archives.py --output-dir dist/v2.0.0
```

[7種類のZIP](INSTALL.md)、ファイル別ハッシュを収めたJSON、ZIP用の `SHA256SUMS.txt` ができます。ブラウザ版の中には同梱ファイルの `MANIFEST_SHA256.txt` も入ります。ZIPは許可したファイルだけを固定順・固定日時で収録します。同じ環境で再ビルドしてハッシュを比較できます。

## テスト

Node.js 20以上と日本語フォントを使います。ネイティブCanvasを使うテストは `MAZE_CANVAS_MODULE_PATH` がないとスキップされます。フル検証ではパッケージの実在パスを指定してください。PlaywrightとChromiumはブラウザ操作テストに使います。

```powershell
npm install --no-save --package-lock=false @napi-rs/canvas playwright
npx playwright install chromium
$env:MAZE_CANVAS_MODULE_PATH = (Resolve-Path node_modules/@napi-rs/canvas).Path
$env:MAZE_TEST_PYTHON = (Resolve-Path $py).Path
& $py -X utf8 -B -m unittest discover -s tests -p "test_*.py"
& $py -X utf8 -B tests/project_pipeline.py --canvas-module $env:MAZE_CANVAS_MODULE_PATH
node tests/title_tab_regression.cjs
node tests/render_regression.cjs
node tests/studio_regression.cjs
```

- Pythonテストは保存形式、契約、タイトル、保留仕様、ZIPの展開、構造と描画、提示方法を検証します。Nodeの品質回帰も呼び出します。
- `project_pipeline.py` はビルドしたZIPから10経路を試します。文章には検査用データを使います。会話や文章の自然さは[利用先で確認](../tests/ACCEPTANCE.md)します。
- `studio_regression.cjs` に展開済みブラウザ版のルートフォルダーを渡すと、配布物での挙動を確認できます。旧6種の初回配置は公開版 `221074a` の固定シードから採取したハッシュとも照合します。
- [品質測定](../tests/QUALITY.md)は時間がかかるため別実行です。検証記録は `tests/tmp/` と `output/` に置きます。

## 公開前

1. 製品版、プラグイン、個別スキルの各版番号を導入ガイドと照合します。
2. 公開対象だけをステージし、`python tools/source_manifest.py` でルートのハッシュ一覧を更新します。更新した一覧もステージし、`python tools/source_manifest.py --check` で確認します。
3. 公開用のZIPを新しい出力先に作成し、ファイル名、ハッシュ、展開後の動作を確認します。ソースのPRとリリースの公開は別の操作です。
