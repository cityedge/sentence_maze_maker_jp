# 文章迷路AIライター セットアップガイド

文章迷路メーカーは、初期状態ではcityedgeが公開している標準の「文章迷路AIライター」を開きます。

標準GPTが開けなくなっている場合、利用するGPTを自分で管理したい場合、InstructionsやKnowledgeを確認したうえで個人用に運用したい場合は、このパッケージから同等のカスタムGPTを登録できます。

この手順はGPTの生成・検証ロジックを変更するためのものではありません。配布されたInstructionsとKnowledgeファイルをそのまま使用してください。

## 1. 標準GPTを使う場合

アプリの**文章迷路AIライターを起動**を押します。

利用できる状態なら、ChatGPT上で標準GPTが開きます。利用者は自分のChatGPTアカウントで会話します。

標準GPTが開かない場合は、次の可能性があります。

- ChatGPTへサインインしていない
- GPTの共有設定が変更された
- GPTが削除または非公開になった
- 利用プランやワークスペース設定でGPTへのアクセスが制限されている

この場合は、以下の手順で自分のGPTを登録できます。

## 2. 自分のGPTを作成できる条件

カスタムGPTの作成・編集には、対応する有料ChatGPTプランと、GPT作成権限が必要です。管理対象ワークスペースでは、管理者設定によって作成や共有が制限される場合があります。

GPTの作成・編集はWeb版ChatGPTで行います。画面名やボタン位置はOpenAIの更新で変わる場合があります。

OpenAI公式参考資料:

- GPTの作成と編集: https://help.openai.com/ja-jp/articles/8554397
- GPTの共有と公開: https://help.openai.com/ja-jp/articles/8798878-sharing-and-publishing-gpts

## 3. 使用するファイル

### Instructions

```text
gpt/GPT_INSTRUCTIONS.txt
```

### Knowledgeへ登録する5ファイル

```text
gpt/knowledge/maze_data_validator.py
gpt/knowledge/maze-ai-request.schema.json
gpt/knowledge/maze-ai-result.schema.json
gpt/knowledge/MAZE_AI_WRITING_RULES.md
gpt/knowledge/run_maze_validator.py
```

**この5ファイルだけ**をKnowledgeへ登録します。

次はKnowledgeへ登録しません。

- `samples/sample-maze-ai-request.json`
- `samples/sample-maze-ai-result.json`
- 過去にGPTが生成した完成結果
- プロジェクトJSON
- `.textmaze`

サンプルのID、文章、タイトルを現在の成果物へ流用する誘因を減らすためです。サンプルは通常の会話へ一時アップロードして試験する用途に限ります。

## 4. GPTを作成する

1. Web版ChatGPTのGPT作成画面を開きます。
2. **作成**または**Create**を選びます。
3. 会話形式のビルダーではなく、設定画面から直接入力しても構いません。
4. 次の項目を設定します。

### 名前

```text
文章迷路AIライター
```

### 説明

```text
文章迷路メーカーから出力された maze-ai-request.json を読み込み、迷路構造に適した企画、タイトル、正解文、誤答文、独立テキスト、装飾文字を生成します。
```

### 会話スターター

```text
文章迷路メーカーから出力した maze-ai-request.json をアップロードしてください。
```

### Instructions

`gpt/GPT_INSTRUCTIONS.txt` の全文をInstructions欄へ貼り付けます。

文章を要約したり、独自に書き換えたりしないでください。特にPython検証、検証基盤エラー、最終的なアプリ側判定に関する部分は、過去の実行問題を踏まえて調整されています。

### Knowledge

前述の5ファイルをアップロードします。

KnowledgeはGPTが参照するファイルです。秘密情報、APIキー、個人情報は追加しないでください。

### 機能

- **Code Interpreter & Data Analysis**: 有効
- **Web検索**: 無効
- **画像生成**: 無効
- **Canvas**: 不要
- **Actions / Apps**: 不要

Python実行は生成品質を高めるための品質アンカーです。ただし、GPTが毎回Pythonを実行すること自体は保証されません。最終的な形式判定は文章迷路メーカーが行います。

## 5. プレビューで試験する

1. `samples/ai-exchange/sample-maze-ai-request.json` を、Knowledgeではなく通常の会話添付としてアップロードします。
2. GPTがJSONコードブロックだけを返すか確認します。
3. 返されたJSONを文章迷路メーカーへ貼り付けます。
4. アプリ側で検証・反映できることを確認します。

試験後、会話は削除しても構いません。サンプルをKnowledgeへ追加しないでください。

## 6. 保存と共有

個人で使用するだけなら、GPTを自分だけが利用できる状態で保存できます。

他人にも使わせる場合は、利用可能な共有レベルからリンク共有または公開を選びます。共有方法はプランとワークスペース設定によって異なります。

公開リンクで共有する場合は、通常は利用者がチャットできる権限だけを付与します。GPTの設定を複製・編集させる必要はありません。

## 7. GPTのURLをアプリへ設定する

1. 作成したGPTを開きます。
2. GPTのURLをコピーします。
3. 文章迷路メーカーの「5. プロジェクト・設定」を開きます。
4. 「GPTリンク設定」の「文章迷路AIライターのURL」へ貼り付けます。
5. 入力欄からフォーカスを外すか、**文章迷路AIライターを起動**を押します。

URLは現在のブラウザの `localStorage` に、次のキーで保存されます。

```text
textMaze.aiGptUrl
```

GPT URLはプロジェクトJSONや `.textmaze` には保存されません。別PC、別ブラウザ、別公開サイトでは改めて設定してください。

標準GPTへ戻す専用ボタンはありません。標準URLを再入力するか、ブラウザのサイトデータから保存値を削除すると、HTMLに組み込まれた初期URLが使われます。

## 8. 運用上の原則

- GPTへ渡す正式入力は `maze-ai-request.json` だけです。
- プロジェクトJSONや `.textmaze` を渡して文章を作らせません。
- GPTへ自然言語だけで新規制作を依頼しません。
- 創作条件を変更するときはアプリ側で変更し、新しい依頼JSONを発行します。
- GPT結果の最終的な合否はアプリ側を正とします。
- Pythonを実行したかどうかと、結果がアプリ検証へ合格するかは別問題です。
- バリデーターとランチャーは配布版をそのまま使用します。

## 9. トラブルシューティング

### Python検証を行わずに結果を返す

現在の設計では、GPTがPythonを必ず実行することを保証していません。アプリ側の検証に合格する結果であれば使用できます。

GPT側が「検証済み」と書いていても、アプリはその説明を信用せず、JSON自体を再検証します。

### ランチャーのエラーでJSONを返さない

Instructionsが旧alpha.2版になっている可能性があります。`gpt/GPT_INSTRUCTIONS.txt` の全文へ差し替えてください。

現行版は、候補内容の不合格と、ランチャー・Knowledge配置などの検証基盤エラーを区別します。検証基盤の問題だけを理由に完成候補を破棄しない設計です。

### Knowledgeファイルを見つけられない

5ファイルがすべて登録されているか確認します。特に `run_maze_validator.py` を忘れないでください。

### 文章ではなく説明を返す

Instructionsが全文入っているか確認します。成功時は、前置きなしのJSONコードブロックだけを返す規則です。

### アプリで結果が不合格になる

同じ依頼JSONと結果JSON、アプリのエラー内容をGPTへ渡して修正させます。創作条件を変えず、エラー区間だけを直すよう依頼してください。
