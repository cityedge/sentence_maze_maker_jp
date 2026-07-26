# 文章迷路エディター固有サンプル

このディレクトリには、エディターの修正・復旧・本体確認用出力を確認するためのサンプルだけを収録しています。

- `sample-invalid-maze-ai-result.json`: 内容上の不備を含むresult
- `sample-preview-maze-ai-result.json`: 本体確認用に形式適合したresult
- `sample-preview-adaptation-report.json`: 形式適合時の変更レポート例
- `sample-result-missing-closers.json.txt`: 末尾の閉じ記号が不足した復旧読込例
- `sample-result-truncated-string.json.txt`: 最後の文字列途中で切れた復旧読込例

正常なrequest/resultはリポジトリルートの `samples/ai-exchange/` を使用してください。
