# 文章迷路AIライター v1.0.0

文章迷路メーカー用のカスタムGPT設定パッケージです。

## 目的

アプリが出力した `maze-ai-request.json` を受け取り、実際の文章容量と分岐構造に合わせて、企画、タイトル、M/W/F区間、K装飾文字を一体生成し、`maze-ai-result.json` 相当のJSONを返します。

## v1.0.0の位置づけ

生成・検証に関するInstructions、作文規則、Pythonランチャー、参照バリデーター、Schemaの動作は `1.0.0-alpha.2.1` から変更していません。

公開版までに行ったのは次だけです。

- Instructionsのファイル名を `GPT_INSTRUCTIONS.txt` へ統一
- パッケージと資料のバージョン表記を統一
- 公開用セットアップ資料を整理

## 構成

```text
GPT_INSTRUCTIONS.txt
GPT_CONFIGURATION.md
README.md
CHANGELOG.md
knowledge/
├─ MAZE_AI_WRITING_RULES.md
├─ maze-ai-request.schema.json
├─ maze-ai-result.schema.json
├─ maze_data_validator.py
└─ run_maze_validator.py
```

## Knowledge

登録するのは `knowledge/` 内の5ファイルだけです。サンプルJSONをKnowledgeへ入れません。

## 検証の位置づけ

GPTはPython検証を行うよう指示されていますが、カスタムGPTが毎回Pythonを実行すること自体は保証されません。

正式な形式上の合否と取込可否は、文章迷路メーカー側の検証結果を正とします。

セットアップ手順はルートの `GPT_SETUP.md` を参照してください。
