# チャットへの提示

この手順は標準・簡易版全自動の両方に適用する。生成済みの本物のPNGを使い、画像生成AIによる描き直しはしない。

1. 今回の `render-report.json` が `ok: true`、`status: rendered`、`validated: true` で、指すPNGとHTMLが実在することを確認する。別の試行や以前の作品の画像を使わない。
2. ホストの画像添付・ファイル登録が必要なら、今回のPNGとHTMLをその正式な方法で添付し、返された参照URIを使う。ホストのネイティブ画像表示か、対応するMarkdown画像を**最終回答で**使う。ツールでの画像検査は最終回答のインライン表示とは別。
3. Markdownの返答は [present_maze.py](../scripts/present_maze.py) で生成できる。プロジェクト・作品データへのリンクは既定で含まない。ローカルファイルを直接表示できるホストでは実在する絶対パスを使い、添付URIが必要なホストでは実際のURIを指定する。URIや `/mnt/data` を存在確認なしで作らない。

```sh
python "SKILL_ROOT/scripts/present_maze.py" --report "OUT/render-report.json" --mode standard
python "SKILL_ROOT/scripts/present_maze.py" --report "OUT/render-report.json" --mode simple-auto --png-uri "実際に登録されたPNGのURI" --html-uri "実際に登録されたHTMLのURI"
```

第1コマンドは絶対ローカルパスを使う。第2コマンドのプレースホルダーをそのまま使わない。出力は完成返答用Markdownで、チャットへのアップロードや画像表示自体は行わない。標準ではタイトル・画像・HTMLリンク、簡易版全自動では画像・HTMLリンクの2項目だけを返す。生成したMarkdownをコードブロックで囲まず、最終回答本文として使う。

両モードとも通常のPNGダウンロードリンクだけで済ませない。ホストのインライン表示が使えないと確認した場合だけ `--inline-unavailable` を付けてPNGリンク＋HTMLリンクに代替する。表示成功を確認できなければ確認済みとは説明しない。表示だけが失敗したときに迷路を再生成する必要はない。

利用者がプロジェクト系データを求めた場合だけ `--include-projects` を付ける。ホストに添付した場合は `--project-uri` と `--textmaze-uri` に実URIを渡す。要求のないときにファイル一覧やZIPリンクを並べない。データは出力先へ保持し、非表示を理由に削除しない。

HTMLだけ完成、未検証、不合格、PNG欠落ではこのスクリプトは成功形式を出さない。既存のエラー・暫定出力方針に従い、作れたものと未完了の箇所を短く報告する。簡易版全自動も失敗時はこの例外を使い、画像や検証成功を捏造しない。
