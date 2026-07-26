# v1.0.0 正式公開構成レビュー

## アプリ

`index.html` は `v1.0.0-beta.3` で確定した実行ロジックを基に、rc.1で公開資料を整備し、正式版では次の表記だけを確定しました。

- ブラウザタイトルと画面タイトルを「文章迷路メーカー v1.0.0」へ統一
- ヘッダー補足表示
- フッターのバージョン名
- `APP_VERSION`

迷路生成、検証、Canvas描画、保存、プリセット、AI連携のロジックは変更していません。

差分行数: 29

## GPT

`GPT_INSTRUCTIONS.txt` はalpha.2.1のInstructionsからVersion行だけを変更しています。

次のKnowledgeファイルはalpha.2.1とバイト単位で同一です。

- `MAZE_AI_WRITING_RULES.md`: 同一 / `34d89aca0649a3f2bea0775bb0dddd53b7008ecec209daa4a33aa76cc7a41944`
- `maze-ai-request.schema.json`: 同一 / `97ecf44944934f6bc462f74ec179776de508dbb18c41ecd6ea2a927d07b4209c`
- `maze-ai-result.schema.json`: 同一 / `eaafc625d56a0330d694aab8a369c8ecde2e2a98a9cd219220001df6d2d58dee`
- `maze_data_validator.py`: 同一 / `74598fff2bb5b433cc8569c23d4e778f41de2d80d09b1614e40c95da63dea8da`
- `run_maze_validator.py`: 同一 / `5e69ab981e5fe308defb3a382a4b4951b545a437a835011cd830fcef08914579`

## データ形式

- `maze-project`: 1.0.0-draft.2
- `.textmaze`: 1.0.0-draft.2
- `maze-ai-request`: 1.0.0-draft.2
- `maze-ai-result`: 1.0.0-draft.2

データ形式とSchemaは変更していません。

## 最終確認対象

- ローカル `file://` で新規生成からPNGまで
- HTTPS公開環境でクリップボード、GPT起動、ファイル保存
- 標準GPTのリンク利用
- 自作GPTのURL設定と復元
- プロジェクト、`.textmaze`、3種類のプリセット集の保存・再読込

## rc.1スモーク試験（正式版の基準）

- JavaScript構文: 合格
- HTML ID重複: なし（116件）
- Chromium `page.set_content()` 起動: 合格
- 初期プリセット: `compactSquare`
- 初期形状のばらつき: `100`
- 新規迷路生成: 合格
- 生成プロジェクトのv1検証: 合格
- `createdWith.appVersion`: `1.0.0-rc.1`
- Canvas描画: 合格
- ページ例外: 0
- コンソールエラー: 0
- GPT Pythonファイルの構文コンパイル: 合格
- 主要サンプル4件のJSON Schema検証: 合格

詳細は `developer/tests/rc1_smoke_test.json` を参照してください。

## v1.0.0最終確認

- rc.1から実行ロジック変更なし
- アプリタイトル: `文章迷路メーカー v1.0.0`
- `APP_VERSION`: `1.0.0`
- JavaScript構文: 合格
- HTML ID重複: なし
- ブラウザ起動・新規迷路生成・Canvas描画: 合格
- ページ例外・コンソールエラー: 0
- GPT Knowledgeの5ファイル: rc.1とバイト単位で同一
- 配布物内の `__pycache__`: なし

詳細は `developer/tests/v1_final_smoke_test.json` を参照してください。


## 付属エディター統合

未公開のv1.0.0正式版へ、文章迷路エディター v0.1.0を `editor/` サブディレクトリとして統合しました。メーカー本体の迷路生成、検証、描画、保存、AI連携ロジックは変更していません。メーカーHTMLへの変更は、付属エディターを開く静的相対リンクと、その表示用CSSだけです。

エディターはv0.1.0-rc.2から実行ロジック変更なしで正式版へ移行しています。SchemaとLICENSEはルートの正本を共有します。統合後の試験結果は `developer/tests/v1_integrated_release_test.json`、エディター固有の資料は `developer/editor/` を参照してください。
