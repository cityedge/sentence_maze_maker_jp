# RC試験結果

対象：文章迷路エディター v0.1.0-rc.2

## 静的確認

- インラインJavaScriptの `node --check`：合格
- HTML ID重複：なし
- 外部JavaScript／外部スタイルシート依存：なし
- 単体HTMLとして起動可能
- 画面タイトル、ヘッダー、フッター、公開APIのバージョンが `0.1.0-rc.2`

## request事前検証

正常な公式サンプルrequestを受理し、次の不正requestを編集状態へ切り替える前に拒否することを確認しました。

- `semanticGuidance`欠落
- `titlePolicy`欠落
- 公式パターン外の区間ID
- HTMLタグを含む悪意ある区間ID
- main／branch関係、連番、分岐元順序の不備

不正requestを拒否した後も、それまで開いていたrequestと編集内容は維持されます。

## 表示安全性

- request由来の区間ID、役割ラベル、装飾ID、正解全文の境界IDをHTMLエスケープ
- 公式パターン外IDを事前拒否
- 悪意あるIDを用いた試験でDOM実行なし

## 基本ブラウザ試験

システムChromiumを用い、次を確認しました。

- 正常request／resultの読み込み
- 正常resultで「検証済み」「メーカー取込可能」と表示
- 不正resultを保持したまま編集可能
- 現在JSONの保存・コピーUIを維持
- 本体確認用JSONはコピー専用
- ページ例外・コンソールエラーなし

詳細：`tests/editor_rc2_browser_test.json`

## 復旧読込試験

rc.1で追加した限定的な復旧読込について、次を再確認しました。

1. 正常JSONは復旧処理を通らない
2. 末尾の閉じ波括弧不足を補完
3. 最後の文字列途中で切断された結果を回収
4. 最後のプロパティ途中で切断された場合、その項目だけを除外
5. 左波括弧だけの入力は復旧不能として拒否

## 下書き自動保存試験

- 自動保存待機中に「ブラウザ下書きを削除」しても、削除後に下書きが再作成されない
- 別requestへ切り替える際、旧requestの待機中編集内容を旧requestのキーへ確定保存してから切り替える

詳細：`tests/editor_rc2_autosave_test.json`

## 進捗表示

文字数だけが一致し、禁止空白などの検証エラーを持つ区間を「検証条件を満たす区間」へ数えないことを確認しました。

試験結果：`9 / 10（90%）`

## 本体確認用JSON

- `contentDesign`が空欄の場合、既定文を使った5項目すべてを変更レポートへ表示
- 本体確認用JSON生成前後で現在の編集resultが変化しない
- 派生resultがエディター内部検証に合格

## 型不正コンテナ

`contentDesign`、`textBySegment`、`decorationTextById`自体がオブジェクトでないresultを読み込んだ場合、空の標準構造へ置換し、その事実と元値を保持しないことを画面へ通知することを確認しました。

## Python参照バリデーター

公式サンプルrequestとRC.2が生成した本体確認用resultを、データ仕様 `1.0.0-draft.2` の `maze_data_validator.py` で検証しました。

```text
request valid: true
result valid: true
errors: []
warnings: []
repairTargets: []
```

詳細：`tests/editor_rc2_reference_validation.json`

## 文章迷路メーカー互換性

文章迷路メーカー v1.0.0の実際の `validateAiResult()` へ、正常resultとRC.2生成の本体確認用resultを渡しました。

```text
normal result: ok
preview result: ok
```

詳細：`tests/editor_rc2_maker_compatibility.json`

## RC判定

詳細レビューで指摘された公開前修正3件と小項目3件を反映し、主要経路の回帰は確認済みです。v0.1.0-rc.2として最終試用可能です。
