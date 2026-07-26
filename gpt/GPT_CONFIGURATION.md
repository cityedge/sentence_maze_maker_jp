# GPT_CONFIGURATION

## GPT名

文章迷路AIライター

## バージョン

1.0.0

生成・検証ロジックは `1.0.0-alpha.2.1` から変更していません。正式版では公開用のファイル名と資料、バージョン表記だけを整理しています。

## 説明

文章迷路メーカーから出力された `maze-ai-request.json` を読み込み、迷路構造に適した企画、タイトル、正解文、誤答文、独立テキスト、装飾文字を生成します。

## 会話スターター

文章迷路メーカーから出力した `maze-ai-request.json` をアップロードしてください。

## Instructions

`GPT_INSTRUCTIONS.txt` の全文を登録します。

## 機能設定

- Code Interpreter & Data Analysis: 有効
- Web検索: 無効
- 画像生成: 無効
- Canvas: 不要
- Apps / Actions: 不要

## Knowledgeへ登録するファイル

`knowledge/` 内の次の5ファイルだけを登録します。

1. `maze_data_validator.py`
2. `maze-ai-request.schema.json`
3. `maze-ai-result.schema.json`
4. `MAZE_AI_WRITING_RULES.md`
5. `run_maze_validator.py`

サンプルのrequest/result、過去の完成結果、プロジェクトJSON、`.textmaze`はKnowledgeへ登録しません。

## 検証ランチャー

ChatGPTのKnowledgeが `/mnt/data` へ平坦配置される場合に対応するため、`run_maze_validator.py` が必要ファイルを探索し、一時的な標準配置を作って参照バリデーターを読み込みます。

```text
runtime/
├─ tools/
│  └─ maze_data_validator.py
└─ schemas/
   ├─ maze-ai-request.schema.json
   └─ maze-ai-result.schema.json
```

入力検証:

```text
python /mnt/data/run_maze_validator.py validate-request /mnt/data/<request>.json
```

request/resultペア検証:

```text
python /mnt/data/run_maze_validator.py validate-pair /mnt/data/<request>.json /mnt/data/<result>.json
```

参照バリデーターの関数名やKnowledge配置に起因する検証基盤エラーと、候補JSONの内容不合格は区別します。検証基盤の問題だけを理由に完成候補を破棄しません。最終的な取込可否は文章迷路メーカー側の検証を正とします。

## 運用原則

- 正式入力は `maze-ai-request.json` のみ
- 創作条件の変更はアプリ側で行い、新しいrequestを発行
- 現在のrequestだけを成果物の根拠にする
- サンプルや過去結果を流用しない
- 候補内容の不合格は該当区間を修正する
- Python実行の有無にかかわらず、最終的にはアプリがJSONを再検証する
